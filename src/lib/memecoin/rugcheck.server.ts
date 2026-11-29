import type { SupabaseClient } from "@supabase/supabase-js";
import { solanaRpc, isSolanaRpcError } from "@/lib/solana/rpc.server";
import { getQuote, JupiterQuoteError, SOL_MINT } from "./jupiter.server";
import { blockedToken2022Extensions, computeHolderConcentration, parseMintAccount } from "./rugcheck";
import { PublicKey } from "@solana/web3.js";
import { getAssociatedTokenAddress } from "@solana/spl-token";
import type { MemeCandidate } from "./scanner.server";
import type { MemeSettings } from "./engine.server";

/* eslint-disable @typescript-eslint/no-explicit-any */
type DB = SupabaseClient<any, any, any>;
const TOKEN_2022 = "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb";
const CACHE_MS = 3 * 60_000;

export interface RugCheckResult {
  passed: boolean;
  failures: string[];
  metrics: Record<string, unknown>;
  checkedAt: string;
  cached?: boolean;
}

export class RugCheckInfrastructureError extends Error {
  readonly infrastructure = true;
  constructor(message: string, readonly cause?: unknown) {
    super(message);
    this.name = "RugCheckInfrastructureError";
  }
}

export class RugCheckRejected extends Error {
  constructor(readonly result: RugCheckResult) {
    super(`rugcheck:${result.failures.join(",")}`);
    this.name = "RugCheckRejected";
  }
}

function decodeBase64(value: string): Uint8Array {
  return Uint8Array.from(atob(value), (character) => character.charCodeAt(0));
}

function cacheKey(candidate: MemeCandidate, settings: MemeSettings): string {
  return `${candidate.mint}:${Math.floor(settings.buy_amount_sol * 1e9)}:${settings.slippage_bps}:${candidate.poolAddress ?? "unknown"}`;
}

async function readCache(db: DB, key: string): Promise<RugCheckResult | null> {
  try {
    const { data } = await db.from("memecoin_rugcheck_cache").select("result,expires_at")
      .eq("cache_key", key).gt("expires_at", new Date().toISOString()).maybeSingle();
    if (!data?.result) return null;
    return { ...(data.result as RugCheckResult), cached: true };
  } catch {
    return null; // Cache storage is optional; chain verification is not.
  }
}

async function writeCache(db: DB, key: string, mint: string, result: RugCheckResult): Promise<void> {
  try {
    await db.from("memecoin_rugcheck_cache").upsert({
      cache_key: key,
      mint,
      result,
      checked_at: result.checkedAt,
      expires_at: new Date(Date.parse(result.checkedAt) + CACHE_MS).toISOString(),
    });
  } catch {
    // Definitive results may be cached, but a cache write must never affect a buy.
  }
}

export async function checkMemecoinRug(db: DB, candidate: MemeCandidate, settings: MemeSettings): Promise<RugCheckResult> {
  if (!settings.rugcheck_enabled) {
    return { passed: true, failures: [], metrics: { disabledByUser: true }, checkedAt: new Date().toISOString() };
  }
  const key = cacheKey(candidate, settings);
  const cached = await readCache(db, key);
  if (cached) return cached;

  const failures: string[] = [];
  const metrics: Record<string, unknown> = {};
  try {
    const account = await solanaRpc<{ value: { owner: string; data: [string, string] } | null }>(
      "getAccountInfo", [candidate.mint, { encoding: "base64", commitment: "confirmed" }],
    );
    if (!account?.value) {
      const result: RugCheckResult = { passed: false, failures: ["mint_account_missing"], metrics, checkedAt: new Date().toISOString() };
      await writeCache(db, key, candidate.mint, result);
      return result;
    }
    const mintData = decodeBase64(account.value.data[0]);
    const mint = parseMintAccount(mintData);
    metrics.mintAuthorityRevoked = mint.mintAuthority === null;
    metrics.freezeAuthorityRevoked = mint.freezeAuthority === null;
    if (!mint.initialized) failures.push("mint_not_initialized");
    if (mint.mintAuthority) failures.push("mint_authority_active");
    if (mint.freezeAuthority) failures.push("freeze_authority_active");
    if (account.value.owner === TOKEN_2022) {
      const extensions = blockedToken2022Extensions(mintData);
      metrics.blockedToken2022Extensions = extensions;
      failures.push(...extensions);
    }

    const [largest, supply] = await Promise.all([
      solanaRpc<{ value: Array<{ address: string; amount: string }> }>(
        "getTokenLargestAccounts", [candidate.mint, { commitment: "confirmed" }],
      ),
      solanaRpc<{ value: { amount: string; decimals: number } }>(
        "getTokenSupply", [candidate.mint, { commitment: "confirmed" }],
      ),
    ]);
    const excluded = new Set<string>(candidate.poolAddress ? [candidate.poolAddress] : []);
    if (candidate.poolAddress) {
      try {
        // Pump bonding curves and identifiable pool owners commonly hold the
        // inventory in an associated token account rather than at the pool
        // state address itself. Exclude both when the address is derivable.
        excluded.add((await getAssociatedTokenAddress(
          new PublicKey(candidate.mint), new PublicKey(candidate.poolAddress), true,
          new PublicKey(account.value.owner),
        )).toBase58());
        metrics.poolVaultExcluded = true;
      } catch {
        metrics.poolVaultExcluded = false;
      }
    }
    const concentration = computeHolderConcentration(largest?.value ?? [], supply.value.amount, excluded);
    metrics.top1HolderPct = concentration.top1Share * 100;
    metrics.top10HolderPct = concentration.top10Share * 100;
    metrics.excludedAccounts = [...excluded];
    if (concentration.top1Share * 100 > settings.rugcheck_top1_max_pct) failures.push("top1_holder_concentration");
    if (concentration.top10Share * 100 > settings.rugcheck_top10_max_pct) failures.push("top10_holder_concentration");

    const buyRaw = Math.floor(settings.buy_amount_sol * 1e9);
    const buyQuote = await getQuote(SOL_MINT, candidate.mint, buyRaw, settings.slippage_bps);
    const tokenRaw = Number(buyQuote.outAmount);
    if (!Number.isFinite(tokenRaw) || tokenRaw <= 0) {
      failures.push("sell_route_missing");
    } else {
      try {
        const sellQuote = await getQuote(candidate.mint, SOL_MINT, Math.floor(tokenRaw), settings.slippage_bps);
        const returnedSol = Number(sellQuote.outAmount);
        const lossPct = buyRaw > 0 ? Math.max(0, ((buyRaw - returnedSol) / buyRaw) * 100) : 100;
        metrics.roundTripLossPct = lossPct;
        if (!(returnedSol > 0)) failures.push("sell_route_missing");
        else if (lossPct > settings.rugcheck_roundtrip_loss_max_pct) failures.push("roundtrip_loss_exceeded");
      } catch (error) {
        if (error instanceof JupiterQuoteError && error.noRoute) failures.push("sell_route_missing");
        else throw error;
      }
    }
  } catch (error) {
    if (isSolanaRpcError(error) || error instanceof RugCheckInfrastructureError) throw error;
    if (error instanceof JupiterQuoteError && (error.status === null || error.status === 429 || error.status >= 500)) {
      throw new RugCheckInfrastructureError(`Rug-check quote infrastructure unavailable (${error.status ?? "network"})`, error);
    }
    if (error instanceof JupiterQuoteError && error.noRoute) {
      if (!failures.includes("sell_route_missing")) failures.push("sell_route_missing");
    } else if (error instanceof Error && /Invalid Solana mint account length/.test(error.message)) {
      failures.push("invalid_mint_account");
    } else {
      throw new RugCheckInfrastructureError("Rug-check infrastructure could not complete", error);
    }
  }

  const result: RugCheckResult = { passed: failures.length === 0, failures: [...new Set(failures)], metrics, checkedAt: new Date().toISOString() };
  await writeCache(db, key, candidate.mint, result);
  return result;
}

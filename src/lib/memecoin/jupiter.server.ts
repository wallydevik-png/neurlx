// On-chain swap execution through Jupiter (the Solana DEX aggregator).
//
// The trading wallet's secret key never leaves the server: it is stored
// encrypted (AES-256-GCM) and only decrypted inside these handlers to sign a
// single transaction.
//
// All RPC goes over plain HTTP JSON-RPC rather than web3.js's `Connection`,
// which drags in a websocket subscription client that cannot resolve in the
// Cloudflare Worker runtime.
import { Keypair, PublicKey, VersionedTransaction } from "@solana/web3.js";
import { getAssociatedTokenAddress } from "@solana/spl-token";
import bs58 from "bs58";
import { mnemonicToSeedWebcrypto, validateMnemonic } from "@scure/bip39";
import { wordlist } from "@scure/bip39/wordlists/english.js";
import {
  inspectSwapTransaction, assertSimulationDeltas, minOutputFromQuote,
  type SwapIntent, type BalanceDeltaInput,
} from "./swapGuard";
import {
  solanaRpcEndpoints, solanaRpcVia, assertSolanaRpcConfigured, submitSignedTransaction,
} from "@/lib/solana/rpc.server";

export const SOL_MINT = "So11111111111111111111111111111111111111112";
const JUP = "https://lite-api.jup.ag/swap/v1";

/**
 * Solana RPC endpoints. There is exactly one authoritative path for the
 * production backend — the server-only SOLANA_RPC_URL secret. Public nodes are
 * a development convenience only; see src/lib/solana/rpc.server.ts.
 */
export function rpcEndpoints(): string[] {
  return solanaRpcEndpoints();
}

export function rpcUrl(): string {
  const url = rpcEndpoints()[0];
  if (!url) assertSolanaRpcConfigured("rpcUrl");
  return url!;
}

async function rpc<T>(method: string, params: unknown[]): Promise<T> {
  return solanaRpcVia<T>(rpcEndpoints(), method, params);
}


async function deriveEd25519(seed: BufferSource, path: number[]): Promise<Keypair> {
  const masterKey = await crypto.subtle.importKey(
    "raw", new TextEncoder().encode("ed25519 seed"),
    { name: "HMAC", hash: "SHA-512" }, false, ["sign"],
  );
  let key = new Uint8Array(await crypto.subtle.sign("HMAC", masterKey, seed));
  for (const index of path) {
    const data = new Uint8Array(37);
    data[0] = 0;
    data.set(key.slice(0, 32), 1);
    new DataView(data.buffer).setUint32(33, index + 0x80000000, false);
    const hmacKey = await crypto.subtle.importKey(
      "raw", key.slice(32),
      { name: "HMAC", hash: "SHA-512" }, false, ["sign"],
    );
    key = new Uint8Array(await crypto.subtle.sign("HMAC", hmacKey, data));
  }
  return Keypair.fromSeed(key.slice(0, 32));
}

/**
 * Every keypair a recovery phrase can plausibly map to, in the order wallets
 * use them: Phantom/Solflare accounts 1-5 (m/44'/501'/i'/0'), the legacy
 * Sollet-style path (m/44'/501'/i'), and the bare BIP39 seed.
 */
async function mnemonicCandidates(mnemonic: string): Promise<Keypair[]> {
  if (!validateMnemonic(mnemonic, wordlist)) throw new Error("Invalid recovery phrase");
  const seed = await mnemonicToSeedWebcrypto(mnemonic);
  const out: Keypair[] = [];
  const seedBuf = new Uint8Array(seed) as unknown as BufferSource;
  for (let i = 0; i < 5; i++) out.push(await deriveEd25519(seedBuf, [44, 501, i, 0]));
  for (let i = 0; i < 5; i++) out.push(await deriveEd25519(seedBuf, [44, 501, i]));
  out.push(Keypair.fromSeed(seed.slice(0, 32)));
  return out;
}

/** Words of a recovery phrase, or null when the secret is a raw key. */
function asMnemonic(secret: string): string | null {
  const words = secret.trim().toLowerCase().split(/\s+/);
  return [12, 15, 18, 21, 24].includes(words.length) ? words.join(" ") : null;
}

function keypairFromRawSecret(trimmed: string): Keypair {
  if (trimmed.startsWith("[")) {
    const parsed = JSON.parse(trimmed) as unknown;
    if (!Array.isArray(parsed) || parsed.length !== 64 || parsed.some(n => !Number.isInteger(n) || n < 0 || n > 255)) {
      throw new Error("Invalid secret-key byte array");
    }
    return Keypair.fromSecretKey(Uint8Array.from(parsed as number[]));
  }
  return Keypair.fromSecretKey(bs58.decode(trimmed));
}

/** All keypairs a secret can unlock (one entry for raw keys). */
export async function candidateKeypairs(secret: string): Promise<Keypair[]> {
  const trimmed = secret.trim();
  const mnemonic = asMnemonic(trimmed);
  return mnemonic ? mnemonicCandidates(mnemonic) : [keypairFromRawSecret(trimmed)];
}

/**
 * Resolve the signing keypair. When `expectedPublicKey` is given (the address
 * stored at import time), the matching derivation is returned so signing always
 * uses the account the desk shows.
 */
export async function keypairFromSecret(secret: string, expectedPublicKey?: string | null): Promise<Keypair> {
  const candidates = await candidateKeypairs(secret);
  if (expectedPublicKey) {
    const match = candidates.find(k => k.publicKey.toBase58() === expectedPublicKey);
    if (match) return match;
  }
  return candidates[0]!;
}

/** Pick the derivation that actually holds SOL, falling back to the first. */
export async function resolveFundedKeypair(secret: string): Promise<{ keypair: Keypair; sol: number }> {
  const candidates = await candidateKeypairs(secret);
  const balances = await Promise.all(candidates.map(async k => {
    try { return await solBalance(k.publicKey.toBase58()); } catch { return 0; }
  }));
  let best = 0;
  for (let i = 1; i < candidates.length; i++) if ((balances[i] ?? 0) > (balances[best] ?? 0)) best = i;
  return { keypair: candidates[best]!, sol: balances[best] ?? 0 };
}


export async function solBalance(pubkey: string): Promise<number> {
  const r = await rpc<{ value: number }>("getBalance", [pubkey, { commitment: "confirmed" }]);
  return (r?.value ?? 0) / 1e9;
}

export async function tokenBalance(owner: string, mint: string): Promise<{ amount: number; decimals: number }> {
  const r = await rpc<{
    value: Array<{ account: { data: { parsed: { info: { tokenAmount: { amount: string; decimals: number } } } } } }>;
  }>("getTokenAccountsByOwner", [owner, { mint }, { encoding: "jsonParsed", commitment: "confirmed" }]);
  const raw = r?.value?.[0]?.account?.data?.parsed?.info?.tokenAmount;
  return { amount: raw ? Number(raw.amount) : 0, decimals: raw?.decimals ?? 0 };
}

/** Every SPL / Token-2022 balance the wallet actually holds, so the desk can
 *  show real memecoin holdings and not only the SOL balance. */
export async function listTokenHoldings(owner: string): Promise<
  Array<{ mint: string; amount: number; uiAmount: number; decimals: number }>
> {
  const programs = [
    "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA",      // SPL Token
    "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb",      // Token-2022
  ];
  type Acc = { account: { data: { parsed: { info: {
    mint: string; tokenAmount: { amount: string; decimals: number; uiAmount: number | null };
  } } } } };
  const out: Array<{ mint: string; amount: number; uiAmount: number; decimals: number }> = [];
  for (const programId of programs) {
    let r: { value?: Acc[] } | null = null;
    try {
      r = await rpc<{ value: Acc[] }>("getTokenAccountsByOwner",
        [owner, { programId }, { encoding: "jsonParsed", commitment: "confirmed" }]);
    } catch { continue; } // one program failing must not hide the other
    for (const acc of r?.value ?? []) {
      const info = acc?.account?.data?.parsed?.info;
      if (!info) continue;
      const ui = info.tokenAmount.uiAmount ?? Number(info.tokenAmount.amount) / 10 ** info.tokenAmount.decimals;
      if (!ui || ui <= 0) continue;
      out.push({
        mint: info.mint, amount: Number(info.tokenAmount.amount),
        uiAmount: ui, decimals: info.tokenAmount.decimals,
      });
    }
  }
  return out.sort((a, b) => b.uiAmount - a.uiAmount);
}

type Quote = { outAmount: string; inAmount: string; priceImpactPct?: string; routePlan?: unknown[] };

export class JupiterQuoteError extends Error {
  constructor(readonly status: number | null, message: string, readonly noRoute = false) {
    super(message);
    this.name = "JupiterQuoteError";
  }
}

export async function getQuote(inputMint: string, outputMint: string, amountRaw: number, slippageBps: number): Promise<Quote> {
  const url = `${JUP}/quote?inputMint=${inputMint}&outputMint=${outputMint}&amount=${Math.floor(amountRaw)}&slippageBps=${slippageBps}&restrictIntermediateTokens=true`;
  let res: Response;
  try {
    res = await fetch(url, { headers: { accept: "application/json" }, signal: AbortSignal.timeout(8_000) });
  } catch (error) {
    throw new JupiterQuoteError(null, `Jupiter quote network failure: ${error instanceof Error ? error.message : "unavailable"}`);
  }
  if (!res.ok) {
    const status = res.status;
    throw new JupiterQuoteError(status, `Jupiter quote failed (${status}): ${await res.text()}`, status === 400 || status === 404);
  }
  const q = await res.json() as Quote;
  if (!q?.outAmount) throw new JupiterQuoteError(404, "No route available for this token", true);
  return q;
}

/** Raw SPL token amount held in an account, from a base64 account blob. */
function tokenAmountFromAccount(base64: string | null | undefined): number {
  if (!base64) return 0;
  const bytes = Uint8Array.from(atob(base64), c => c.charCodeAt(0));
  if (bytes.length < 72) return 0;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  return Number(view.getBigUint64(64, true));
}

type SimAccount = { lamports: number; data: [string, string] } | null;

/**
 * Simulate the built transaction and read the resulting balances, so the
 * guard can compare intended value movement against actual value movement
 * before any signature exists.
 */
async function simulateDeltas(
  tx: VersionedTransaction, owner: string, outAta: string, inAta: string | null,
): Promise<BalanceDeltaInput> {
  const addresses = [owner, outAta, ...(inAta ? [inAta] : [])];
  const pre = await rpc<{ value: SimAccount[] }>("getMultipleAccounts",
    [addresses, { encoding: "base64", commitment: "confirmed" }]);

  const encoded = btoa(String.fromCharCode(...tx.serialize()));
  const sim = await rpc<{
    value: { err: unknown; logs?: string[]; accounts?: SimAccount[] };
  }>("simulateTransaction", [encoded, {
    encoding: "base64", sigVerify: false, replaceRecentBlockhash: true,
    commitment: "confirmed", accounts: { encoding: "base64", addresses },
  }]);

  if (sim?.value?.err) {
    throw new Error(`Swap simulation failed: ${JSON.stringify(sim.value.err)}`);
  }
  const post = sim?.value?.accounts ?? [];
  const out: BalanceDeltaInput = {
    lamportsBefore: pre?.value?.[0]?.lamports ?? 0,
    lamportsAfter: post[0]?.lamports ?? 0,
    outputBefore: tokenAmountFromAccount(pre?.value?.[1]?.data?.[0]),
    outputAfter: tokenAmountFromAccount(post[1]?.data?.[0]),
  };
  if (inAta) {
    out.inputBefore = tokenAmountFromAccount(pre?.value?.[2]?.data?.[0]);
    out.inputAfter = tokenAmountFromAccount(post[2]?.data?.[0]);
  }
  return out;
}

/** Quote -> build -> VERIFY -> sign -> send. Returns the transaction signature. */
export async function swap(opts: {
  secret: string; publicKey?: string | null; inputMint: string; outputMint: string; amountRaw: number; slippageBps: number;
  submissionMode?: "standard" | "private"; maxTipLamports?: number;
}): Promise<{ signature: string; outAmount: number; priceImpactPct: number }> {
  const kp = await keypairFromSecret(opts.secret, opts.publicKey);
  const quote = await getQuote(opts.inputMint, opts.outputMint, opts.amountRaw, opts.slippageBps);

  const buildRes = await fetch(`${JUP}/swap`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      quoteResponse: quote,
      userPublicKey: kp.publicKey.toBase58(),
      wrapAndUnwrapSol: true,
      dynamicComputeUnitLimit: true,
      prioritizationFeeLamports: { priorityLevelWithMaxLamports: { maxLamports: 2_000_000, priorityLevel: "high" } },
    }),
  });
  if (!buildRes.ok) throw new Error(`Jupiter swap build failed (${buildRes.status}): ${await buildRes.text()}`);
  const { swapTransaction } = await buildRes.json() as { swapTransaction: string };

  const tx = VersionedTransaction.deserialize(Uint8Array.from(atob(swapTransaction), c => c.charCodeAt(0)));

  // ---- Do not sign anything the aggregator sends until it is verified. ----
  // The transaction is opaque: the only safe assumption is that it is hostile
  // until its structure AND its simulated effect both match this exact trade.
  const owner = kp.publicKey.toBase58();
  const intent: SwapIntent = {
    owner,
    inputMint: opts.inputMint,
    outputMint: opts.outputMint,
    maxInputRaw: Math.floor(opts.amountRaw),
    minOutputRaw: minOutputFromQuote(Number(quote.outAmount), opts.slippageBps),
  };
  inspectSwapTransaction(tx, intent);

  const ownerKey = new PublicKey(owner);
  const outAta = opts.outputMint === SOL_MINT
    ? ownerKey
    : await getAssociatedTokenAddress(new PublicKey(opts.outputMint), ownerKey);
  const inAta = opts.inputMint === SOL_MINT
    ? null
    : (await getAssociatedTokenAddress(new PublicKey(opts.inputMint), ownerKey)).toBase58();
  assertSimulationDeltas(intent, await simulateDeltas(tx, owner, outAta.toBase58(), inAta));

  tx.sign([kp]);

  const encoded = btoa(String.fromCharCode(...tx.serialize()));
  // Private routing is transport-only: these are the exact bytes that passed
  // inspection/simulation and were signed above. Failure falls back to the
  // authoritative standard RPC path without rebuilding or re-signing.
  const { signature } = await submitSignedTransaction(
    encoded, opts.submissionMode ?? "standard", opts.maxTipLamports ?? 0,
  );

  // A signature only means the transaction was ACCEPTED for propagation. Under
  // memecoin congestion a large share of swaps are dropped or land with an
  // on-chain error, and recording those as filled positions is how the desk
  // ends up tracking trades that never happened. Confirm before returning.
  await confirmSignature(signature);

  return {
    signature,
    outAmount: Number(quote.outAmount),
    priceImpactPct: Number(quote.priceImpactPct ?? 0) * 100,
  };
}


type SigStatus = {
  value: Array<{ confirmationStatus?: string; err?: unknown } | null>;
};

/** Poll until the swap is confirmed on-chain, or throw with the real reason. */
export async function confirmSignature(signature: string, timeoutMs = 45_000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  let lastSeen: string | null = null;
  while (Date.now() < deadline) {
    await new Promise(r => setTimeout(r, 1_200));
    let status: SigStatus | null = null;
    try {
      status = await rpc<SigStatus>("getSignatureStatuses", [[signature], { searchTransactionHistory: true }]);
    } catch {
      continue; // transient RPC failure — keep polling until the deadline
    }
    const entry = status?.value?.[0];
    if (!entry) continue;
    if (entry.err) {
      throw new Error(`Swap failed on-chain (${signature.slice(0, 12)}…): ${JSON.stringify(entry.err)}`);
    }
    lastSeen = entry.confirmationStatus ?? null;
    if (lastSeen === "confirmed" || lastSeen === "finalized") return;
  }
  throw new Error(
    `Swap was not confirmed within ${Math.round(timeoutMs / 1000)}s (${signature.slice(0, 12)}…, last status: ${lastSeen ?? "unknown"}). ` +
    `It may still land — check the wallet before retrying.`,
  );
}

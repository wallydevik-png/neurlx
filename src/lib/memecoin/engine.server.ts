// Memecoin sniper engine: scan -> gate -> execute -> manage exits.
import type { SupabaseClient } from "@supabase/supabase-js";
import { priceForMint, aiThesis, type MemeCandidate } from "./scanner.server";
import { swap, tokenBalance, SOL_MINT } from "./jupiter.server";
import { decryptJSON } from "@/lib/crypto.server";
import { evaluateLossStreakAfterClose, isLossCooldownActive } from "@/lib/risk/lossStreak";
import { runBoundedCycleLoop } from "./cycleLoop";
import { computeBuyFundingNeed } from "./executionCosts";
import { EXIT_DEFAULTS, decideExit, reentryAllowed, solEntryAllowed } from './exitRules';

/* eslint-disable @typescript-eslint/no-explicit-any */
type DB = SupabaseClient<any, any, any>;

export type MemeSettings = {
  enabled: boolean; autotrade: boolean; buy_amount_sol: number; max_open_positions: number;
  take_profit_pct: number; stop_loss_pct: number; trailing_stop_pct: number;
  min_liquidity_usd: number; min_score: number; slippage_bps: number; max_daily_loss_sol: number;
  rugcheck_enabled: boolean;
  rugcheck_top1_max_pct: number;
  rugcheck_top10_max_pct: number;
  rugcheck_roundtrip_loss_max_pct: number;
  submission_mode: "standard" | "private";
  private_max_tip_lamports: number;
  consecutive_loss_limit: number;
  cooldown_minutes: number;
} & typeof EXIT_DEFAULTS;

export const DEFAULTS: MemeSettings = {
  ...EXIT_DEFAULTS,
  enabled: false, autotrade: false, buy_amount_sol: 0.05, max_open_positions: 3,
  take_profit_pct: 60, stop_loss_pct: 25, trailing_stop_pct: 20,
  min_liquidity_usd: 25000, min_score: 70, slippage_bps: 300, max_daily_loss_sol: 0.25,
  rugcheck_enabled: true, rugcheck_top1_max_pct: 20, rugcheck_top10_max_pct: 50,
  rugcheck_roundtrip_loss_max_pct: 25, submission_mode: "standard", private_max_tip_lamports: 0,
  consecutive_loss_limit: 3, cooldown_minutes: 120,
};

export async function loadSettings(db: DB, userId: string): Promise<MemeSettings> {
  const { data } = await db.from("memecoin_settings").select("*").eq("user_id", userId).maybeSingle();
  if (!data) {
    await db.from("memecoin_settings").insert({ user_id: userId }).select().maybeSingle();
    return DEFAULTS;
  }
  return { ...DEFAULTS, ...data } as MemeSettings;
}

async function loadWalletSecret(_db: DB, userId: string): Promise<{ publicKey: string; secret: string } | null> {
  // The NeurlX Trading Vault is the ONLY source of trading capital. The user
  // deposits SOL/USDC into their own vault address; profits and losses stay
  // there; a linked/external wallet is a withdrawal destination and identity
  // marker only, and is never read as a balance or spent from.
  //
  // vault_wallets is RLS-enabled with zero policies, so it is unreachable
  // from any browser session; only the service-role client below can read it,
  // and every read is scoped by user_id, making cross-user signing
  // structurally impossible.
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: vault } = await supabaseAdmin.from("vault_wallets")
    .select("public_key,encrypted_secret").eq("user_id", userId).maybeSingle();
  if (!vault?.encrypted_secret) return null;
  const payload = await decryptJSON<{ secret: string }>(vault.encrypted_secret);
  return { publicKey: vault.public_key as string, secret: payload.secret };
}


export type ScanTelemetry = {
  universe: number; scored: number;
  verdicts: { snipe: number; watch: number; avoid: number };
  /** True when the live scan came back empty (provider rate-limit/outage) and
   *  the recently persisted feed was reused instead. */
  stale?: boolean;
};

/** Refresh the scanned universe and persist the ranked candidates. */
export async function refreshSignals(db: DB): Promise<{ candidates: MemeCandidate[]; scan: ScanTelemetry }> {
  const { scanMemecoinsDetailed } = await import("./scanner.server");
  const { loadMemecoinScoringConfig } = await import("./scoringConfig.server");
  const config = await loadMemecoinScoringConfig(db);
  let liveMints: string[] = [];
  const liveSince = new Date(Date.now() - 5 * 60_000).toISOString();
  const { data: liveRows } = await db.from("memecoin_live_candidates")
    .select("mint").gte("detected_at", liveSince).order("detected_at", { ascending: false }).limit(100);
  liveMints = (liveRows ?? []).map((row: { mint: string }) => row.mint);
  await db.from("memecoin_live_candidates").delete()
    .lt("detected_at", new Date(Date.now() - 15 * 60_000).toISOString());
  const res = await scanMemecoinsDetailed(20, liveMints, config);
  if (!res.candidates.length) {
    // A rate-limited provider must not look like an empty market. Reuse the
    // recent persisted feed so exits/entries can still be evaluated, and say
    // so through telemetry.
    const since = new Date(Date.now() - 20 * 60 * 1000).toISOString();
    const { data } = await db.from("memecoin_signals").select("*")
      .gte("created_at", since).order("score", { ascending: false }).limit(20);
    const cached: MemeCandidate[] = (data ?? []).map((r: Record<string, unknown>) => ({
      mint: r.mint as string, symbol: r.symbol as string, name: (r.name as string) ?? "",
      score: Number(r.score), verdict: r.verdict as MemeCandidate["verdict"],
      priceUsd: Number(r.price_usd), liquidityUsd: Number(r.liquidity_usd),
      volume24hUsd: Number(r.volume_24h_usd), fdvUsd: Number(r.fdv_usd),
      ageMinutes: Number(r.age_minutes), change5m: Number(r.change_5m),
      change1h: Number(r.change_1h), buySellRatio: Number(r.buy_sell_ratio),
      reasons: (r.reasons as string[]) ?? [], riskFlags: (r.risk_flags as string[]) ?? [],
      aiThesis: (r.ai_thesis as string) ?? undefined,
      volume5mUsd: 0, change6h: 0, txns24h: 0, url: "",
    } as MemeCandidate));
    const verdicts = { snipe: 0, watch: 0, avoid: 0 };
    for (const c of cached) verdicts[c.verdict]++;
    return { candidates: cached, scan: { universe: cached.length, scored: cached.length, verdicts, stale: true } };
  }
  const candidates = res.candidates;
  const theses = await aiThesis(candidates);

  if (candidates.length) {
    // Replace-per-mint rather than blind insert: the old code appended a new
    // row on every scan, so the same token accumulated dozens of duplicate
    // rows within the 6h window and the feed looked frozen.
    const mints = candidates.map(c => c.mint);
    await db.from("memecoin_signals").delete().in("mint", mints);
    const { data: persisted, error: signalError } = await db.from("memecoin_signals").insert(candidates.map(c => ({
      mint: c.mint, symbol: c.symbol, name: c.name, score: c.score, verdict: c.verdict,
      price_usd: c.priceUsd, liquidity_usd: c.liquidityUsd, volume_24h_usd: c.volume24hUsd,
      fdv_usd: c.fdvUsd, age_minutes: Math.min(c.ageMinutes, 2147483647),
      change_5m: c.change5m, change_1h: c.change1h, buy_sell_ratio: c.buySellRatio,
      reasons: c.reasons, risk_flags: c.riskFlags, ai_thesis: theses[c.symbol] ?? null,
      pool_address: c.poolAddress ?? null,
    }))).select("id,mint,score,verdict,price_usd,risk_flags");
    if (signalError) throw new Error(`Signal persistence failed: ${signalError.message}`);
    const { recordSignalOutcomes } = await import("./outcomes.server");
    await recordSignalOutcomes(db, persisted ?? []);
    // Keep the feed tight — only the recent window matters for a sniper.
    const cutoff = new Date(Date.now() - 6 * 60 * 60 * 1000).toISOString();
    await db.from("memecoin_signals").delete().lt("created_at", cutoff);
  }
  return {
    candidates: candidates.map(c => ({ ...c, aiThesis: theses[c.symbol] } as MemeCandidate)),
    scan: { universe: res.universe, scored: res.scored, verdicts: res.verdicts },
  };
}

async function lossCooldownUntil(db: DB, userId: string): Promise<string | null> {
  const { data, error } = await db.from("memecoin_safety_state").select("cooldown_until")
    .eq("user_id", userId).maybeSingle();
  if (error) throw new Error(`Loss-streak safety state unavailable: ${error.message}`);
  return data?.cooldown_until && isLossCooldownActive(data.cooldown_until) ? data.cooldown_until as string : null;
}

async function updateLossCooldownAfterClose(db: DB, userId: string, settings: MemeSettings): Promise<void> {
  const [{ data: state }, { data: recent }] = await Promise.all([
    db.from("memecoin_safety_state").select("last_close_id,cooldown_until").eq("user_id", userId).maybeSingle(),
    db.from("memecoin_positions").select("id,pnl_sol,closed_at").eq("user_id", userId)
      .eq("status", "closed").order("closed_at", { ascending: false }).limit(20),
  ]);
  const latest = recent?.[0];
  if (!latest || state?.last_close_id === latest.id) return;
  const streak = evaluateLossStreakAfterClose((recent ?? []).map((row: { pnl_sol: number | null; closed_at: string }) => ({
    pnl: Number(row.pnl_sol ?? 0), closedAt: row.closed_at,
  })), { consecutiveLossLimit: settings.consecutive_loss_limit, cooldownMinutes: settings.cooldown_minutes });
  const cooldownUntil = streak.triggered
    ? new Date(Date.now() + Math.max(1, settings.cooldown_minutes) * 60_000).toISOString()
    : (state?.cooldown_until && isLossCooldownActive(state.cooldown_until) ? state.cooldown_until as string : null);
  await db.from("memecoin_safety_state").upsert({
    user_id: userId,
    last_close_id: latest.id,
    cooldown_until: cooldownUntil,
    updated_at: new Date().toISOString(),
  });
}

/** Open a snipe on one candidate, funded from the user's vault balance. */
export async function buyCandidate(db: DB, userId: string, c: MemeCandidate, s: MemeSettings) {
  const cooldownUntil = await lossCooldownUntil(db, userId);
  if (cooldownUntil) throw new Error(`loss_streak_cooldown:${cooldownUntil}`);
  if (s.enhanced_rules_enabled) {
    const { data: lastExit, error } = await db.from('memecoin_reentry_state').select('closed_at,exit_reason')
      .eq('user_id', userId).eq('mint', c.mint).maybeSingle();
    if (error) throw new Error('Re-entry safety state unavailable');
    if (lastExit && !reentryAllowed(Date.parse(lastExit.closed_at), lastExit.exit_reason, Date.now(), s)) throw new Error('token_reentry_cooldown');
    const { marketForMints } = await import('./scanner.server');
    const solMarket = await marketForMints([SOL_MINT]);
    const solChange = solMarket[SOL_MINT]?.change1h ?? null;
    if (solChange === null) console.warn('[memecoin] SOL market gate price unavailable; fail-open for this optional gate');
    if (!solEntryAllowed(solChange, s)) throw new Error('sol_market_gate');
  }

  // Shared manual + autonomous boundary: every buy passes on-chain rug checks
  // before any vault reservation or signing operation can occur.
  const { checkMemecoinRug, RugCheckRejected } = await import("./rugcheck.server");
  const rugCheck = await checkMemecoinRug(db, c, s);
  await db.from("memecoin_signals").update({ rug_check: rugCheck }).eq("mint", c.mint);
  if (!rugCheck.passed) throw new RugCheckRejected(rugCheck);

  const wallet = await loadWalletSecret(db, userId);
  if (!wallet) throw new Error("Your NeurlX vault is not ready yet — open the Vault page to create your deposit address");

  // Spend against AVAILABLE vault balance, not the raw on-chain figure: the
  // raw number still contains SOL committed to open positions, SOL claimed by
  // trades already in flight, and the fee reserve.
  const { vaultBalances } = await import("@/lib/vault/wallet.server");
  const { reserveVaultSol, releaseVaultSol, computeSpendableSol } = await import("@/lib/vault/funding.server");
  const balances = await vaultBalances(db as unknown as SupabaseClient, userId, wallet.publicKey);
  if (balances.error) throw new Error(`Vault balance unavailable: ${balances.error}`);

  const needed = computeBuyFundingNeed(s.buy_amount_sol, s.submission_mode, s.private_max_tip_lamports);
  // Atomic claim: the database serialises this per user, so two concurrent
  // snipes can never both spend the same SOL.
  const claim = await reserveVaultSol(
    userId, needed,
    computeSpendableSol(balances.sol, balances.reservedSol, balances.feeReserveSol),
    { purpose: "memecoin_buy", reference: c.mint },
  );
  if (!claim.granted || !claim.id) {
    throw new Error(
      `Only ${Math.max(0, claim.available).toFixed(4)} SOL is available in your vault — need ${needed.toFixed(4)} including fees ` +
      `(${balances.sol.toFixed(4)} on-chain, ${balances.reservedSol.toFixed(4)} in open positions, ${claim.reserved.toFixed(4)} reserved by trades in flight)`,
    );
  }

  let result: Awaited<ReturnType<typeof swap>>;
  try {
    result = await swap({
      secret: wallet.secret, publicKey: wallet.publicKey, inputMint: SOL_MINT, outputMint: c.mint,
      amountRaw: Math.floor(s.buy_amount_sol * 1e9), slippageBps: s.slippage_bps,
      submissionMode: s.submission_mode, maxTipLamports: s.private_max_tip_lamports,
    });
  } catch (e) {
    // Failed or unconfirmed swap: hand the funds straight back. No position
    // row is written unless the transaction actually confirmed on-chain.
    await releaseVaultSol(userId, claim.id, "released");
    throw e;
  }

  const { data } = await db.from("memecoin_positions").insert({
    user_id: userId, mint: c.mint, symbol: c.symbol, status: "open",
    amount_sol: s.buy_amount_sol, tokens: result.outAmount,
    entry_price_usd: c.priceUsd, peak_price_usd: c.priceUsd,
    entry_tx: result.signature, score: c.score,
  }).select().maybeSingle();
  // The open position now carries the exposure, so the claim is consumed
  // rather than returned to the available pool.
  await releaseVaultSol(userId, claim.id, "consumed");
  return { position: data, signature: result.signature, priceImpactPct: result.priceImpactPct };
}


/** Sell an open snipe back to SOL. */
export async function sellPosition(db: DB, userId: string, positionId: string, reason: string) {
  const { data: pos } = await db.from("memecoin_positions").select("*")
    .eq("id", positionId).eq("user_id", userId).maybeSingle();
  if (!pos || pos.status !== "open") throw new Error("Position is not open");

  const wallet = await loadWalletSecret(db, userId);
  if (!wallet) throw new Error("No trading wallet key is configured");

  const held = await tokenBalance(wallet.publicKey, pos.mint as string);
  if (held.amount <= 0) {
    await db.from("memecoin_positions").update({
      status: "closed", exit_reason: "no_tokens_held", closed_at: new Date().toISOString(),
    }).eq("id", positionId);
    const settings = await loadSettings(db, userId);
    await updateLossCooldownAfterClose(db, userId, settings);
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    await supabaseAdmin.from('memecoin_reentry_state').upsert({ user_id: userId, mint: pos.mint,
      closed_at: new Date().toISOString(), exit_reason: 'no_tokens_held' });
    return { closed: true, signature: null };
  }

  const settings = await loadSettings(db, userId);
  const result = await swap({
    secret: wallet.secret, publicKey: wallet.publicKey, inputMint: pos.mint as string, outputMint: SOL_MINT,
    amountRaw: held.amount, slippageBps: Math.max(settings.slippage_bps, 500),
    submissionMode: settings.submission_mode, maxTipLamports: settings.private_max_tip_lamports,
  });

  const outSol = result.outAmount / 1e9;
  const pnlSol = outSol - Number(pos.amount_sol);
  const price = await priceForMint(pos.mint as string);

  await db.from("memecoin_positions").update({
    status: "closed", exit_tx: result.signature, exit_reason: reason,
    exit_price_usd: price, pnl_sol: pnlSol,
    pnl_pct: Number(pos.amount_sol) > 0 ? (pnlSol / Number(pos.amount_sol)) * 100 : 0,
    closed_at: new Date().toISOString(),
  }).eq("id", positionId);
  await updateLossCooldownAfterClose(db, userId, settings);

  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  await supabaseAdmin.from('memecoin_reentry_state').upsert({ user_id: userId, mint: pos.mint,
    closed_at: new Date().toISOString(), exit_reason: reason });

  return { closed: true, signature: result.signature, pnlSol };
}

/** Trailing stop / take-profit / stop-loss enforcement on open snipes. */
export async function manageOpenPositions(db: DB, userId: string, s: MemeSettings) {
  const { data: open } = await db.from("memecoin_positions").select("*")
    .eq("user_id", userId).eq("status", "open");
  const actions: string[] = [];

  for (const pos of open ?? []) {
    const price = await priceForMint(pos.mint as string);
    if (!price) continue;
    const entry = Number(pos.entry_price_usd) || price;
    const peak = Math.max(Number(pos.peak_price_usd) || entry, price);
    const decision = decideExit({ entry, peak, openedAt: Date.parse(pos.opened_at),
      ...(pos.stop_price_usd != null ? { stop: Number(pos.stop_price_usd) } : {}) }, price, Date.now(), s);
    await db.from("memecoin_positions").update({ peak_price_usd: decision.peak, stop_price_usd: decision.stop }).eq("id", pos.id);
    const reason = decision.reason;

    if (reason) {
      try {
        await sellPosition(db, userId, pos.id as string, reason);
        actions.push(`${pos.symbol}:${reason}`);
      } catch (e) {
        actions.push(`${pos.symbol}:exit_failed:${e instanceof Error ? e.message : "error"}`);
      }
    }
  }
  return actions;
}

/** One full autonomous memecoin cycle for a user. */
export async function runMemecoinCycle(db: DB, userId: string, shared?: Awaited<ReturnType<typeof refreshSignals>>) {
  const s = await loadSettings(db, userId);
  if (!s.enabled) return { skipped: "disabled", exits: [] as string[], entries: [] as string[], scan: null };

  const exits = await manageOpenPositions(db, userId, s);
  const entries: string[] = [];
  const notes: string[] = [];

  const refreshed = shared ?? await refreshSignals(db);
  const candidates = refreshed.candidates;
  // Scan telemetry is returned on every path — the user needs to SEE that the
  // scanner looked at 180 tokens and 2 were snipeable rather than assume the
  // sniper is dead.
  const scan = refreshed.scan;
  if (!s.autotrade) {
    return { skipped: "autotrade_off", exits, entries, notes, scan, scanned: candidates.length };
  }

  const cooldownUntil = await lossCooldownUntil(db, userId);
  if (cooldownUntil) {
    notes.push(`loss_streak_cooldown:${cooldownUntil}`);
    return { skipped: `loss_streak_cooldown:${cooldownUntil}`, exits, entries, notes, scan };
  }

  // Daily loss circuit breaker.
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const { data: closedToday } = await db.from("memecoin_positions")
    .select("pnl_sol").eq("user_id", userId).eq("status", "closed").gte("closed_at", since);
  const realised = (closedToday ?? []).reduce((a: number, r: { pnl_sol: number | null }) => a + Number(r.pnl_sol ?? 0), 0);
  if (realised <= -Math.abs(s.max_daily_loss_sol)) {
    return { skipped: `daily_loss_cap:${realised.toFixed(3)}SOL`, exits, entries, notes, scan };
  }

  const { data: openNow } = await db.from("memecoin_positions").select("id,mint")
    .eq("user_id", userId).eq("status", "open");
  const openMints = new Set((openNow ?? []).map((p: { mint: string }) => p.mint));
  let slots = s.max_open_positions - (openNow?.length ?? 0);

  for (const c of candidates) {
    if (slots <= 0) break;
    if (openMints.has(c.mint)) continue;
    if (c.verdict !== "snipe") { notes.push(`${c.symbol}:verdict_${c.verdict}`); continue; }
    if (c.score < s.min_score) { notes.push(`${c.symbol}:score_${c.score}<${s.min_score}`); continue; }
    if (c.liquidityUsd < s.min_liquidity_usd) { notes.push(`${c.symbol}:liquidity`); continue; }
    try {
      const r = await buyCandidate(db, userId, c, s);
      entries.push(`${c.symbol}@${c.score}:${r.signature.slice(0, 10)}`);
      slots -= 1;
    } catch (e) {
      notes.push(`${c.symbol}:buy_failed:${e instanceof Error ? e.message : "error"}`);
    }
  }

  return { exits, entries, notes, scan, scanned: candidates.length };
}

/** Repeat complete passes inside the cron budget; each pass and every buy is awaited. */
export async function runMemecoinCycleLoop(db: DB, userId: string, deadlineMs: number, minGapMs = 4000, shared?: Awaited<ReturnType<typeof refreshSignals>>) {
  return runBoundedCycleLoop(() => runMemecoinCycle(db, userId, shared), deadlineMs, minGapMs);
}

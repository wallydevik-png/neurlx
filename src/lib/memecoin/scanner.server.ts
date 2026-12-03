// Memecoin market intelligence.
//
// Data source: DexScreener's public API (no key required), which covers every
// Solana DEX pair including brand-new pump.fun graduations. The scoring model
// below is deliberately deterministic — it encodes what actually separates a
// tradable Solana memecoin from a rug: real locked liquidity, genuine two-sided
// volume, healthy buy pressure, an age band where momentum is real but the
// launch snipers have already been washed out, and a market cap that still has
// room to run. An AI thesis is layered on top for the human reading the desk,
// but it never overrides the hard risk gates.

import { geckoTerminalBaseMints, mergeCandidateMints, type GeckoTerminalPoolResponse } from "./discovery";
import { DEFAULT_SCORING_CONFIG, type MemeScoringConfig } from "./scoringConfig";

const DEX_BASE = "https://api.dexscreener.com";
const GECKO_NEW_POOLS = "https://api.geckoterminal.com/api/v2/networks/solana/new_pools";
const SOL_MINT = "So11111111111111111111111111111111111111112";

export type MemeCandidate = {
  mint: string;
  symbol: string;
  name: string;
  priceUsd: number;
  liquidityUsd: number;
  volume24hUsd: number;
  volume5mUsd: number;
  fdvUsd: number;
  ageMinutes: number;
  change5m: number;
  change1h: number;
  change6h: number;
  buySellRatio: number;
  txns24h: number;
  score: number;
  verdict: "snipe" | "watch" | "avoid";
  reasons: string[];
  riskFlags: string[];
  url: string;
  /** Deepest pool address, used to exclude identifiable pool vaults in holder checks. */
  poolAddress?: string;
  aiThesis?: string;
};

type DexPair = {
  chainId: string;
  dexId: string;
  pairAddress?: string;
  url: string;
  baseToken: { address: string; name: string; symbol: string };
  quoteToken: { address: string; symbol: string };
  priceUsd?: string;
  liquidity?: { usd?: number };
  volume?: Record<string, number>;
  priceChange?: Record<string, number>;
  txns?: Record<string, { buys: number; sells: number }>;
  fdv?: number;
  marketCap?: number;
  pairCreatedAt?: number;
  info?: { socials?: unknown[]; websites?: unknown[] };
};

async function getJson<T>(url: string, timeoutMs = 8000, attempt = 0): Promise<T | null> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: ctrl.signal, headers: { accept: "application/json" } });
    // DexScreener rate-limits bursts (a manual scan followed immediately by a
    // cycle). Without a retry every request returned null and the cycle
    // honestly reported "looked at 0 tokens" as if the market were empty.
    if ((res.status === 429 || res.status >= 500) && attempt < 2) {
      clearTimeout(timer);
      await new Promise(r => setTimeout(r, 700 * (attempt + 1)));
      return getJson<T>(url, timeoutMs, attempt + 1);
    }
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/** Rotating search terms. A fixed four-term list returned the same mature,
 *  high-liquidity pools on every single scan, which is why the candidate list
 *  never changed and nothing ever cleared the score gate. The rotation is
 *  seeded by the clock so consecutive cycles explore different slices. */
const SEARCH_TERMS = [
  "pump", "bonk", "wif", "moon", "cat", "dog", "inu", "pepe",
  "meme", "sol", "trump", "ai", "baby", "elon", "chad", "wojak",
];

function rotatingTerms(count = 4): string[] {
  const offset = Math.floor(Date.now() / 60_000) % SEARCH_TERMS.length;
  return Array.from({ length: count }, (_, i) => SEARCH_TERMS[(offset + i * 3) % SEARCH_TERMS.length]!);
}

/** Fresh-launch and paid-attention feeds. These return token addresses only,
 *  so the pair data is hydrated in one batched request below. */
async function fetchDiscoveryMints(): Promise<string[]> {
  const feeds = [
    `${DEX_BASE}/token-profiles/latest/v1`,
    `${DEX_BASE}/token-boosts/latest/v1`,
    `${DEX_BASE}/token-boosts/top/v1`,
  ];
  const [gecko, ...results] = await Promise.all([
    getJson<GeckoTerminalPoolResponse>(GECKO_NEW_POOLS),
    ...feeds.map(f => getJson<Array<{ chainId?: string; tokenAddress?: string }>>(f)),
  ]);
  // GeckoTerminal is additive and fail-soft: an outage never removes the
  // existing DexScreener sources or changes downstream scoring/gates.
  const mints = new Set<string>(geckoTerminalBaseMints(gecko ?? {}));
  for (const list of results) {
    for (const t of list ?? []) {
      if (t?.chainId !== "solana" || !t.tokenAddress) continue;
      mints.add(t.tokenAddress);
    }
  }
  return [...mints];
}

/** Hydrate raw mints into full pair snapshots (batched, 30 per request). */
async function hydrateMints(mints: string[]): Promise<DexPair[]> {
  const batches: string[][] = [];
  for (let i = 0; i < mints.length; i += 30) batches.push(mints.slice(i, i + 30));
  const results = await Promise.all(
    batches.map(b => getJson<{ pairs?: DexPair[] }>(`${DEX_BASE}/latest/dex/tokens/${b.join(",")}`)),
  );
  return results.flatMap(r => r?.pairs ?? []);
}

/** Pull a broad slice of the live Solana memecoin market. */
export async function fetchSolanaPairs(liveMints: string[] = []): Promise<DexPair[]> {
  const [discoveryMints, ...searchResults] = await Promise.all([
    fetchDiscoveryMints(),
    ...rotatingTerms().map(q =>
      getJson<{ pairs?: DexPair[] }>(`${DEX_BASE}/latest/dex/search?q=${encodeURIComponent(q)}`)),
  ]);
  const mints = mergeCandidateMints(discoveryMints, liveMints);
  const hydrated = mints.length ? await hydrateMints(mints) : [];
  const all = [...hydrated, ...searchResults.flatMap(r => r?.pairs ?? [])];

  // One entry per token: keep the deepest pool, which is the one a sniper
  // would actually route through.
  const best = new Map<string, DexPair>();
  for (const p of all) {
    if (p?.chainId !== "solana") continue;
    if (p.quoteToken?.address !== SOL_MINT && p.quoteToken?.symbol !== "USDC") continue;
    const key = p.baseToken?.address;
    if (!key) continue;
    const prev = best.get(key);
    if (!prev || Number(p.liquidity?.usd ?? 0) > Number(prev.liquidity?.usd ?? 0)) best.set(key, p);
  }
  return [...best.values()];
}


const STABLE_OR_MAJOR = new Set(["SOL", "WSOL", "USDC", "USDT", "JUP", "JITOSOL", "MSOL", "BSOL", "WBTC", "WETH"]);

/** The scoring brain. 0-100, plus the reasoning a trader can audit. */
export function scoreCandidate(p: DexPair, cfg: MemeScoringConfig = DEFAULT_SCORING_CONFIG): MemeCandidate | null {
  const symbol = (p.baseToken?.symbol ?? "").toUpperCase();
  if (!symbol || STABLE_OR_MAJOR.has(symbol)) return null;

  const priceUsd = Number(p.priceUsd ?? 0);
  const liquidityUsd = Number(p.liquidity?.usd ?? 0);
  const volume24hUsd = Number(p.volume?.["h24"] ?? 0);
  const volume5mUsd = Number(p.volume?.["m5"] ?? 0);
  const volume1hUsd = Number(p.volume?.["h1"] ?? 0);
  const fdvUsd = Number(p.fdv ?? p.marketCap ?? 0);
  const change5m = Number(p.priceChange?.["m5"] ?? 0);
  const change1h = Number(p.priceChange?.["h1"] ?? 0);
  const change6h = Number(p.priceChange?.["h6"] ?? 0);
  const t24 = p.txns?.["h24"] ?? { buys: 0, sells: 0 };
  const t1h = p.txns?.["h1"] ?? { buys: 0, sells: 0 };
  const txns24h = t24.buys + t24.sells;
  const buySellRatio = t1h.sells > 0 ? t1h.buys / t1h.sells : t1h.buys > 0 ? 3 : 1;
  const ageMinutes = p.pairCreatedAt ? Math.round((Date.now() - p.pairCreatedAt) / 60000) : 99999;

  if (!priceUsd || !liquidityUsd) return null;

  const reasons: string[] = [];
  const riskFlags: string[] = [];
  let score = cfg.base_score;

  if (liquidityUsd >= cfg.liquidity_deep_usd) { score += cfg.liquidity_deep_points; reasons.push(`Deep liquidity $${Math.round(liquidityUsd).toLocaleString()} — clean exits`); }
  else if (liquidityUsd >= cfg.liquidity_solid_usd) { score += cfg.liquidity_solid_points; reasons.push(`Solid liquidity $${Math.round(liquidityUsd).toLocaleString()}`); }
  else if (liquidityUsd >= cfg.liquidity_tradable_usd) { score += cfg.liquidity_tradable_points; reasons.push(`Tradable liquidity $${Math.round(liquidityUsd).toLocaleString()}`); }
  else { score -= cfg.liquidity_thin_penalty; riskFlags.push(`Thin liquidity $${Math.round(liquidityUsd).toLocaleString()} — slippage and exit risk`); }

  const turnover = liquidityUsd > 0 ? volume24hUsd / liquidityUsd : 0;
  if (turnover >= cfg.turnover_healthy_min && turnover <= cfg.turnover_healthy_max) { score += cfg.turnover_healthy_points; reasons.push(`Healthy turnover ${turnover.toFixed(1)}x liquidity in 24h`); }
  else if (turnover > cfg.turnover_healthy_max) { score += cfg.turnover_hyper_points; riskFlags.push(`Hyper-rotational turnover ${turnover.toFixed(0)}x — bot-dominated`); }
  else if (turnover < cfg.turnover_low) { score -= cfg.turnover_low_penalty; riskFlags.push("Volume is drying up relative to pool size"); }

  if (buySellRatio >= cfg.buy_pressure_strong) { score += cfg.buy_pressure_strong_points; reasons.push(`Buy pressure ${buySellRatio.toFixed(2)}:1 over the last hour`); }
  else if (buySellRatio >= cfg.buy_pressure_mild) { score += cfg.buy_pressure_mild_points; reasons.push(`Mild net buying ${buySellRatio.toFixed(2)}:1`); }
  else if (buySellRatio < cfg.buy_pressure_distribution) { score -= cfg.buy_pressure_distribution_penalty; riskFlags.push(`Distribution — sellers outpacing buyers (${buySellRatio.toFixed(2)}:1)`); }

  if (ageMinutes < cfg.age_bot_minutes) { score -= cfg.age_bot_penalty; riskFlags.push(`Under ${cfg.age_bot_minutes} minutes old — launch-bot window, unverified liquidity`); }
  else if (ageMinutes <= cfg.age_momentum_max_minutes) { score += cfg.age_momentum_points; reasons.push(`Age ${ageMinutes < 60 ? `${ageMinutes}m` : `${Math.round(ageMinutes / 60)}h`} — inside the momentum window`); }
  else if (ageMinutes > cfg.age_old_minutes) { score -= cfg.age_old_penalty; riskFlags.push("Older token — momentum edge is weaker"); }

  if (change5m > cfg.momentum_vertical_5m) { score -= cfg.momentum_vertical_penalty; riskFlags.push(`Vertical 5m candle +${change5m.toFixed(0)}% — chasing the top`); }
  else if (change5m > cfg.momentum_stacked_5m && change1h > cfg.momentum_stacked_1h) { score += cfg.momentum_stacked_points; reasons.push(`Stacked momentum: +${change5m.toFixed(1)}% 5m, +${change1h.toFixed(1)}% 1h`); }
  else if (change1h < cfg.momentum_breakdown_1h) { score -= cfg.momentum_breakdown_penalty; riskFlags.push(`Breaking down -${Math.abs(change1h).toFixed(0)}% on the hour`); }
  if (change6h > 0 && change1h > 0) { score += cfg.trend_points; reasons.push("Trend intact across 1h and 6h"); }

  if (fdvUsd > 0 && fdvUsd < cfg.fdv_micro_max_usd) { score += cfg.fdv_micro_points; reasons.push(`Micro cap $${Math.round(fdvUsd).toLocaleString()} — asymmetric upside`); }
  else if (fdvUsd > cfg.fdv_large_min_usd) { score -= cfg.fdv_large_penalty; riskFlags.push("Large cap already — limited multiple left"); }

  if (fdvUsd > 0 && liquidityUsd / fdvUsd < cfg.rug_liquidity_fdv_ratio) { score -= cfg.rug_liquidity_fdv_penalty; riskFlags.push("Liquidity is tiny versus market cap — classic rug shape"); }
  if (txns24h < cfg.low_txns_24h) { score -= cfg.low_txns_penalty; riskFlags.push(`Only ${txns24h} trades in 24h — illiquid crowd`); }
  if (!p.info?.socials?.length && !p.info?.websites?.length) { score -= cfg.no_social_penalty; riskFlags.push("No socials or website attached"); }
  if (volume5mUsd === 0 && volume1hUsd === 0) { score -= cfg.inactivity_penalty; riskFlags.push("No trading activity in the last hour"); }

  score = Math.max(0, Math.min(100, Math.round(score)));
  // Immutable safety floors are deliberately NOT part of the versioned config.
  const hardFail = liquidityUsd < 15_000 || buySellRatio < 0.6 || (fdvUsd > 0 && liquidityUsd / fdvUsd < 0.008);
  const verdict: MemeCandidate["verdict"] = hardFail ? "avoid" : score >= cfg.snipe_threshold ? "snipe" : score >= cfg.watch_threshold ? "watch" : "avoid";

  return {
    mint: p.baseToken.address,
    symbol,
    name: p.baseToken.name ?? symbol,
    priceUsd, liquidityUsd, volume24hUsd, volume5mUsd, fdvUsd, ageMinutes,
    change5m, change1h, change6h, buySellRatio, txns24h,
    score, verdict, reasons, riskFlags,
    url: p.url,
    poolAddress: p.pairAddress,
  };
}

export interface MemeScanResult {
  candidates: MemeCandidate[];
  /** How many distinct Solana tokens the discovery feeds returned. */
  universe: number;
  /** How many survived basic parsing and were actually scored. */
  scored: number;
  /** Distribution of verdicts across everything scored, so the desk can show
   *  "we looked at 180 tokens, 2 were snipeable" instead of an empty list. */
  verdicts: { snipe: number; watch: number; avoid: number };
}

/** Scan the live market and return ranked candidates plus scan telemetry. */
export async function scanMemecoinsDetailed(
  limit = 20,
  liveMints: string[] = [],
  config: MemeScoringConfig = DEFAULT_SCORING_CONFIG,
): Promise<MemeScanResult> {
  const pairs = await fetchSolanaPairs(liveMints);
  const scored = pairs
    .map((pair) => scoreCandidate(pair, config))
    .filter((c): c is MemeCandidate => c !== null)
    .sort((a, b) => b.score - a.score);
  const verdicts = { snipe: 0, watch: 0, avoid: 0 };
  for (const c of scored) verdicts[c.verdict]++;
  return { candidates: scored.slice(0, limit), universe: pairs.length, scored: scored.length, verdicts };
}

/** Scan the live market and return ranked candidates. */
export async function scanMemecoins(
  limit = 20,
  liveMints: string[] = [],
  config: MemeScoringConfig = DEFAULT_SCORING_CONFIG,
): Promise<MemeCandidate[]> {
  return (await scanMemecoinsDetailed(limit, liveMints, config)).candidates;
}

/** Live price for one mint (used for open-position management). */
export async function priceForMint(mint: string): Promise<number | null> {
  const r = await getJson<{ pairs?: DexPair[] }>(`${DEX_BASE}/latest/dex/tokens/${mint}`);
  const best = (r?.pairs ?? [])
    .filter(p => p.chainId === "solana")
    .sort((a, b) => Number(b.liquidity?.usd ?? 0) - Number(a.liquidity?.usd ?? 0))[0];
  const price = Number(best?.priceUsd ?? 0);
  return price > 0 ? price : null;
}

/** Read each mint once for the union of paper positions, not once per bot. */
export async function marketForMints(mints: string[], deadline = Date.now() + 15000) {
  const market: Record<string, { price: number; liquidity: number; change1h: number | null }> = {};
  const unique = [...new Set(mints)];
  for (let offset = 0; offset < unique.length && Date.now() < deadline; offset += 30) {
    const pairs = await getJson<DexPair[]>(`${DEX_BASE}/tokens/v1/solana/${unique.slice(offset, offset + 30).join(',')}`, 5000);
    for (const pair of pairs ?? []) {
      const mint = pair.baseToken.address;
      const price = Number(pair.priceUsd), liquidity = Number(pair.liquidity?.usd ?? 0);
      if (pair.chainId !== 'solana' || !(price > 0) || (market[mint]?.liquidity ?? -1) >= liquidity) continue;
      market[mint] = { price, liquidity, change1h: pair.priceChange?.['h1'] ?? null };
    }
  }
  return market;
}

/**
 * Optional AI narrative for the top candidates. Purely explanatory — the
 * numeric gates above are what actually authorise a trade.
 */
export async function aiThesis(candidates: MemeCandidate[]): Promise<Record<string, string>> {
  const key = process.env["LOVABLE_API_KEY"];
  if (!key || !candidates.length) return {};
  const brief = candidates.slice(0, 5).map(c => ({
    symbol: c.symbol, score: c.score, liq: Math.round(c.liquidityUsd), fdv: Math.round(c.fdvUsd),
    ageMin: c.ageMinutes, c5m: c.change5m, c1h: c.change1h, bsRatio: +c.buySellRatio.toFixed(2),
    flags: c.riskFlags,
  }));
  try {
    const res = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", "Lovable-API-Key": key },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          { role: "system", content: "You are an elite Solana memecoin trader. For each token give ONE punchy sentence (max 22 words) on whether the setup is worth sniping and why. Return strict JSON: {\"SYMBOL\":\"thesis\"}." },
          { role: "user", content: JSON.stringify(brief) },
        ],
        response_format: { type: "json_object" },
      }),
    });
    if (!res.ok) return {};
    const json = await res.json() as { choices?: Array<{ message?: { content?: string } }> };
    const text = json.choices?.[0]?.message?.content ?? "{}";
    const parsed = JSON.parse(text) as Record<string, string>;
    return parsed;
  } catch {
    return {};
  }
}

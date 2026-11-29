export const SCORING_CONFIG_KEYS = [
  "base_score",
  "liquidity_deep_usd", "liquidity_deep_points",
  "liquidity_solid_usd", "liquidity_solid_points",
  "liquidity_tradable_usd", "liquidity_tradable_points", "liquidity_thin_penalty",
  "turnover_healthy_min", "turnover_healthy_max", "turnover_healthy_points",
  "turnover_hyper_points", "turnover_low", "turnover_low_penalty",
  "buy_pressure_strong", "buy_pressure_strong_points",
  "buy_pressure_mild", "buy_pressure_mild_points", "buy_pressure_distribution", "buy_pressure_distribution_penalty",
  "age_bot_minutes", "age_bot_penalty", "age_momentum_max_minutes", "age_momentum_points", "age_old_minutes", "age_old_penalty",
  "momentum_vertical_5m", "momentum_vertical_penalty", "momentum_stacked_5m", "momentum_stacked_1h", "momentum_stacked_points",
  "momentum_breakdown_1h", "momentum_breakdown_penalty", "trend_points",
  "fdv_micro_max_usd", "fdv_micro_points", "fdv_large_min_usd", "fdv_large_penalty",
  "rug_liquidity_fdv_ratio", "rug_liquidity_fdv_penalty", "low_txns_24h", "low_txns_penalty",
  "no_social_penalty", "inactivity_penalty", "snipe_threshold", "watch_threshold",
] as const;

export type ScoringConfigKey = (typeof SCORING_CONFIG_KEYS)[number];
export type MemeScoringConfig = Record<ScoringConfigKey, number>;

export const DEFAULT_SCORING_CONFIG: MemeScoringConfig = {
  base_score: 40,
  liquidity_deep_usd: 250_000, liquidity_deep_points: 16,
  liquidity_solid_usd: 80_000, liquidity_solid_points: 12,
  liquidity_tradable_usd: 25_000, liquidity_tradable_points: 6, liquidity_thin_penalty: 20,
  turnover_healthy_min: 3, turnover_healthy_max: 40, turnover_healthy_points: 14,
  turnover_hyper_points: 4, turnover_low: 0.5, turnover_low_penalty: 12,
  buy_pressure_strong: 1.6, buy_pressure_strong_points: 12,
  buy_pressure_mild: 1.15, buy_pressure_mild_points: 6, buy_pressure_distribution: 0.8, buy_pressure_distribution_penalty: 14,
  age_bot_minutes: 15, age_bot_penalty: 10, age_momentum_max_minutes: 4320, age_momentum_points: 10, age_old_minutes: 43_200, age_old_penalty: 4,
  momentum_vertical_5m: 25, momentum_vertical_penalty: 12, momentum_stacked_5m: 2, momentum_stacked_1h: 5, momentum_stacked_points: 12,
  momentum_breakdown_1h: -15, momentum_breakdown_penalty: 12, trend_points: 4,
  fdv_micro_max_usd: 2_000_000, fdv_micro_points: 8, fdv_large_min_usd: 150_000_000, fdv_large_penalty: 8,
  rug_liquidity_fdv_ratio: 0.015, rug_liquidity_fdv_penalty: 15, low_txns_24h: 150, low_txns_penalty: 10,
  no_social_penalty: 6, inactivity_penalty: 15, snipe_threshold: 72, watch_threshold: 55,
};

export function sanitizeScoringConfig(value: unknown, fallback: MemeScoringConfig = DEFAULT_SCORING_CONFIG): MemeScoringConfig {
  const input = value && typeof value === "object" ? value as Record<string, unknown> : {};
  const output = { ...fallback };
  for (const key of SCORING_CONFIG_KEYS) {
    const raw = input[key];
    if (raw == null || raw === "") continue;
    const candidate = Number(raw);
    if (Number.isFinite(candidate) && Math.abs(candidate) <= 1_000_000_000_000) output[key] = candidate;
  }
  output.snipe_threshold = Math.max(0, Math.min(100, output.snipe_threshold));
  output.watch_threshold = Math.max(0, Math.min(output.snipe_threshold, output.watch_threshold));
  return output;
}

export function configFromSuggestion(
  active: MemeScoringConfig,
  direction: "tighten" | "review",
): MemeScoringConfig {
  if (direction === "review") return { ...active };
  const snipe = Math.min(100, active.snipe_threshold + 2);
  return sanitizeScoringConfig({
    ...active,
    snipe_threshold: snipe,
    watch_threshold: Math.min(snipe, active.watch_threshold + 1),
  });
}

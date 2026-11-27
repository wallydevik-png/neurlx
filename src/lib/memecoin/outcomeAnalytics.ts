export const OUTCOME_HORIZONS = ["5m", "15m", "60m"] as const;
export type OutcomeHorizon = (typeof OUTCOME_HORIZONS)[number];

export interface OutcomeSample {
  score: number;
  riskFlags?: string[] | null;
  entryReferencePrice: number;
  price5m?: number | null;
  price15m?: number | null;
  price60m?: number | null;
}

export interface ReturnStats {
  sampleSize: number;
  winRate: number | null;
  meanReturn: number | null;
  medianReturn: number | null;
  worstReturn: number | null;
}

export interface OutcomeGroupStats {
  key: string;
  horizons: Record<OutcomeHorizon, ReturnStats>;
}

export interface ScoringSuggestion {
  key: string;
  sampleSize: number;
  direction: "tighten" | "review";
  reason: string;
  overfittingWarning: string;
}

export function scoreBucket(score: number): string {
  const safe = Number.isFinite(score) ? Math.max(0, Math.min(100, score)) : 0;
  const lower = Math.min(80, Math.floor(safe / 20) * 20);
  return `${lower}-${lower + 19}`;
}

export function returnAtHorizon(sample: OutcomeSample, horizon: OutcomeHorizon): number | null {
  const entry = sample.entryReferencePrice;
  const price = horizon === "5m" ? sample.price5m : horizon === "15m" ? sample.price15m : sample.price60m;
  if (!Number.isFinite(entry) || entry <= 0 || price == null || !Number.isFinite(price) || price < 0) return null;
  return (price - entry) / entry;
}

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) return sorted[middle] ?? 0;
  return ((sorted[middle - 1] ?? 0) + (sorted[middle] ?? 0)) / 2;
}

export function summarizeReturns(samples: OutcomeSample[], horizon: OutcomeHorizon): ReturnStats {
  const returns = samples
    .map((sample) => returnAtHorizon(sample, horizon))
    .filter((value): value is number => value !== null);
  if (!returns.length) {
    return { sampleSize: 0, winRate: null, meanReturn: null, medianReturn: null, worstReturn: null };
  }
  return {
    sampleSize: returns.length,
    winRate: returns.filter((value) => value > 0).length / returns.length,
    meanReturn: returns.reduce((sum, value) => sum + value, 0) / returns.length,
    medianReturn: median(returns),
    worstReturn: Math.min(...returns),
  };
}

export function buildOutcomeAnalytics(samples: OutcomeSample[]): {
  scoreBuckets: OutcomeGroupStats[];
  riskFlags: OutcomeGroupStats[];
} {
  const buckets = new Map<string, OutcomeSample[]>();
  const flags = new Map<string, OutcomeSample[]>();
  for (const sample of samples) {
    const bucket = scoreBucket(sample.score);
    buckets.set(bucket, [...(buckets.get(bucket) ?? []), sample]);
    for (const flag of new Set(sample.riskFlags ?? [])) {
      if (!flag.trim()) continue;
      flags.set(flag, [...(flags.get(flag) ?? []), sample]);
    }
  }
  const summarizeGroups = (groups: Map<string, OutcomeSample[]>): OutcomeGroupStats[] =>
    [...groups.entries()]
      .sort(([a], [b]) => a.localeCompare(b, undefined, { numeric: true }))
      .map(([key, group]) => ({
        key,
        horizons: {
          "5m": summarizeReturns(group, "5m"),
          "15m": summarizeReturns(group, "15m"),
          "60m": summarizeReturns(group, "60m"),
        },
      }));
  return { scoreBuckets: summarizeGroups(buckets), riskFlags: summarizeGroups(flags) };
}

export const MIN_SCORING_SUGGESTION_SAMPLES = 30;
export const OVERFITTING_WARNING =
  "Forward-test results are exploratory. Small regimes, survivor bias, and repeated tuning can make suggestions unreliable; review out-of-sample evidence before approving.";

export function suggestScoringAdjustments(groups: OutcomeGroupStats[]): ScoringSuggestion[] {
  const suggestions: ScoringSuggestion[] = [];
  for (const group of groups) {
    const stats = group.horizons["60m"];
    if (stats.sampleSize < MIN_SCORING_SUGGESTION_SAMPLES || stats.meanReturn === null || stats.winRate === null) continue;
    if (stats.meanReturn < 0 && stats.winRate < 0.5) {
      suggestions.push({
        key: group.key,
        sampleSize: stats.sampleSize,
        direction: "tighten",
        reason: `60-minute mean return ${(stats.meanReturn * 100).toFixed(2)}% and win rate ${(stats.winRate * 100).toFixed(1)}% support tightening this bucket only after human review.`,
        overfittingWarning: OVERFITTING_WARNING,
      });
    } else {
      suggestions.push({
        key: group.key,
        sampleSize: stats.sampleSize,
        direction: "review",
        reason: `60-minute mean return ${(stats.meanReturn * 100).toFixed(2)}% and win rate ${(stats.winRate * 100).toFixed(1)}%; no automatic scoring change is recommended.`,
        overfittingWarning: OVERFITTING_WARNING,
      });
    }
  }
  return suggestions;
}

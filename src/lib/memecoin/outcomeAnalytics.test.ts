import { describe, expect, it } from "vitest";
import {
  MIN_SCORING_SUGGESTION_SAMPLES,
  buildOutcomeAnalytics,
  returnAtHorizon,
  scoreBucket,
  suggestScoringAdjustments,
  summarizeReturns,
  type OutcomeSample,
} from "./outcomeAnalytics";

const sample = (score: number, entry = 100, p5 = 105, p15 = 95, p60 = 90): OutcomeSample => ({
  score,
  riskFlags: ["thin_liquidity"],
  entryReferencePrice: entry,
  price5m: p5,
  price15m: p15,
  price60m: p60,
});

describe("outcome analytics", () => {
  it("computes returns from the entry reference without inventing missing prices", () => {
    expect(returnAtHorizon(sample(50), "5m")).toBeCloseTo(0.05);
    expect(returnAtHorizon(sample(50), "15m")).toBeCloseTo(-0.05);
    expect(returnAtHorizon({ ...sample(50), price60m: null }, "60m")).toBeNull();
    expect(returnAtHorizon(sample(50, 0), "5m")).toBeNull();
  });

  it("uses bounded 20-point score buckets including 100", () => {
    expect(scoreBucket(0)).toBe("0-19");
    expect(scoreBucket(20)).toBe("20-39");
    expect(scoreBucket(99.9)).toBe("80-99");
    expect(scoreBucket(100)).toBe("80-99");
  });

  it("computes sample size, win rate, mean, median and worst return per horizon", () => {
    const stats = summarizeReturns([sample(50, 100, 110), sample(50, 100, 90), sample(50, 100, 100)], "5m");
    expect(stats).toEqual({
      sampleSize: 3,
      winRate: 1 / 3,
      meanReturn: 0,
      medianReturn: 0,
      worstReturn: -0.1,
    });
  });

  it("aggregates independently by score bucket and risk flag", () => {
    const analytics = buildOutcomeAnalytics([sample(10), { ...sample(70), riskFlags: ["mint_authority"] }]);
    expect(analytics.scoreBuckets.map((group) => group.key)).toEqual(["0-19", "60-79"]);
    expect(analytics.riskFlags.map((group) => group.key)).toEqual(["mint_authority", "thin_liquidity"]);
  });

  it("suppresses scoring suggestions below 30 resolved 60-minute samples", () => {
    const few = buildOutcomeAnalytics(Array.from({ length: MIN_SCORING_SUGGESTION_SAMPLES - 1 }, () => sample(10))).scoreBuckets;
    expect(suggestScoringAdjustments(few)).toEqual([]);
    const enough = buildOutcomeAnalytics(Array.from({ length: MIN_SCORING_SUGGESTION_SAMPLES }, () => sample(10))).scoreBuckets;
    const suggestions = suggestScoringAdjustments(enough);
    expect(suggestions).toHaveLength(1);
    expect(suggestions[0]).toMatchObject({ sampleSize: 30, direction: "tighten" });
    expect(suggestions[0]?.overfittingWarning).toMatch(/overfitting|survivor bias/i);
  });
});

import { describe, expect, it } from "vitest";
import { configFromSuggestion, DEFAULT_SCORING_CONFIG, sanitizeScoringConfig } from "./scoringConfig";

describe("versioned memecoin scoring config", () => {
  it("preserves current scoring constants as safe defaults", () => {
    expect(DEFAULT_SCORING_CONFIG).toMatchObject({ base_score: 40, snipe_threshold: 72, watch_threshold: 55 });
    expect(sanitizeScoringConfig(null)).toEqual(DEFAULT_SCORING_CONFIG);
  });

  it("falls back per field for malformed or non-finite values", () => {
    const config = sanitizeScoringConfig({ snipe_threshold: 80, base_score: "bad", turnover_low: null });
    expect(config.snipe_threshold).toBe(80);
    expect(config.base_score).toBe(40);
    expect(config.turnover_low).toBe(0.5);
  });

  it("keeps watch at or below snipe and only tightens after human approval", () => {
    const next = configFromSuggestion(DEFAULT_SCORING_CONFIG, "tighten");
    expect(next.snipe_threshold).toBe(74);
    expect(next.watch_threshold).toBe(56);
    expect(configFromSuggestion(DEFAULT_SCORING_CONFIG, "review")).toEqual(DEFAULT_SCORING_CONFIG);
    expect(sanitizeScoringConfig({ snipe_threshold: 50, watch_threshold: 90 }).watch_threshold).toBe(50);
  });
});

import { describe, expect, it } from "vitest";
import { computeBuyFundingNeed } from "./executionCosts";

describe("memecoin execution cost accounting", () => {
  it("keeps the existing amount and fee reserve in standard mode", () => {
    expect(computeBuyFundingNeed(0.05, "standard", 2_000_000)).toBeCloseTo(0.06);
  });

  it("adds the private per-user tip cap to the atomic reservation", () => {
    expect(computeBuyFundingNeed(0.05, "private", 2_000_000)).toBeCloseTo(0.062);
  });

  it("rejects invalid amounts or tip caps", () => {
    expect(() => computeBuyFundingNeed(-1, "standard", 0)).toThrow();
    expect(() => computeBuyFundingNeed(0.05, "private", -1)).toThrow();
  });
});

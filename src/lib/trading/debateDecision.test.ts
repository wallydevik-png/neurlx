import { describe, expect, it } from "vitest";
import { applyDebateDecision, type DebateAnalysis } from "./debateDecision";

const analysis = (verdict: DebateAnalysis["verdict"], sizeMultiplier = 1): DebateAnalysis => ({
  role: "risk_manager",
  verdict,
  sizeMultiplier,
  reason: "test",
});

describe("post-committee debate decision", () => {
  it("passes an approved committee size through unchanged", () => {
    expect(applyDebateDecision(100, [analysis("approve"), analysis("approve")])).toEqual({
      approved: true, size: 100, verdict: "approve", sizeMultiplier: 1,
    });
  });

  it("uses the smallest reduction and can never increase size", () => {
    expect(applyDebateDecision(100, [analysis("reduce", 0.5), analysis("reduce", 0.25), analysis("approve", 9)])).toEqual({
      approved: true, size: 25, verdict: "reduce", sizeMultiplier: 0.25,
    });
  });

  it("lets any analyst veto and clamps unsafe multipliers", () => {
    expect(applyDebateDecision(100, [analysis("approve"), analysis("veto")])).toMatchObject({ approved: false, size: 0 });
    expect(applyDebateDecision(100, [analysis("reduce", -2)])).toMatchObject({ approved: true, size: 0 });
    expect(applyDebateDecision(100, [analysis("reduce", Number.NaN)])).toMatchObject({ size: 100 });
  });

  it("cannot originate a trade when committee size is zero", () => {
    expect(applyDebateDecision(0, [analysis("approve", 2)])).toMatchObject({ approved: false, size: 0 });
  });
});

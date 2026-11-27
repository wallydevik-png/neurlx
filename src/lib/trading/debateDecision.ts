export type DebateVerdict = "approve" | "reduce" | "veto";
export type DebateRole = "bull" | "bear" | "risk_manager";

export interface DebateAnalysis {
  role: DebateRole;
  verdict: DebateVerdict;
  sizeMultiplier: number;
  reason: string;
}

export interface AppliedDebateDecision {
  approved: boolean;
  size: number;
  verdict: DebateVerdict;
  sizeMultiplier: number;
}

/** A debate can only preserve or reduce an already-approved committee trade. */
export function applyDebateDecision(committeeApprovedSize: number, analyses: DebateAnalysis[]): AppliedDebateDecision {
  const original = Math.max(0, committeeApprovedSize);
  if (original === 0) return { approved: false, size: 0, verdict: "veto", sizeMultiplier: 0 };
  if (analyses.some((analysis) => analysis.verdict === "veto")) {
    return { approved: false, size: 0, verdict: "veto", sizeMultiplier: 0 };
  }
  const reductions = analyses
    .filter((analysis) => analysis.verdict === "reduce")
    .map((analysis) => Number.isFinite(analysis.sizeMultiplier) ? Math.max(0, Math.min(1, analysis.sizeMultiplier)) : 1);
  const multiplier = reductions.length ? Math.min(...reductions) : 1;
  return {
    approved: true,
    size: original * multiplier,
    verdict: reductions.length ? "reduce" : "approve",
    sizeMultiplier: multiplier,
  };
}

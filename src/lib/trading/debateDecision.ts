export type DebateVerdict = "approve" | "reduce" | "veto";
export type DebateRole = "bull" | "bear" | "risk_manager";

export interface DebateAnalysis {
  role: DebateRole;
  verdict: DebateVerdict;
  sizeMultiplier: number;
  reason: string;
}

export function canRunDebate(usedCalls: number, dailyCap: number, requiredCalls = 3): boolean {
  return usedCalls >= 0 && requiredCalls > 0 && usedCalls + requiredCalls <= Math.max(0, Math.floor(dailyCap));
}

export function parseDebateAnalysis(role: DebateRole, text: string): DebateAnalysis {
  const value = JSON.parse(text) as { verdict?: unknown; sizeMultiplier?: unknown; reason?: unknown };
  if (value.verdict !== "approve" && value.verdict !== "reduce" && value.verdict !== "veto") throw new Error("invalid verdict");
  if (typeof value.sizeMultiplier !== "number" || !Number.isFinite(value.sizeMultiplier) || value.sizeMultiplier < 0 || value.sizeMultiplier > 1) {
    throw new Error("invalid size multiplier");
  }
  if (typeof value.reason !== "string" || !value.reason.trim() || value.reason.length > 600) throw new Error("invalid reason");
  return {
    role,
    verdict: value.verdict,
    sizeMultiplier: value.verdict === "veto" ? 0 : value.verdict === "approve" ? 1 : value.sizeMultiplier,
    reason: value.reason.trim(),
  };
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

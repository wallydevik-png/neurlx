export interface ClosedPnlPoint {
  pnl: number;
  closedAt: string;
}

export interface LossStreakSettings {
  consecutiveLossLimit: number;
  cooldownMinutes: number;
}

export interface LossStreakState {
  streak: number;
  cooldownUntil: string | null;
  triggered: boolean;
}

export function computeLossStreak(
  points: ClosedPnlPoint[],
  breakEvenEpsilon = 0,
): number {
  let streak = 0;
  const ordered = [...points].sort((a, b) => Date.parse(a.closedAt) - Date.parse(b.closedAt));
  for (const point of ordered) {
    if (!Number.isFinite(point.pnl)) continue;
    if (point.pnl > breakEvenEpsilon) streak = 0;
    else if (point.pnl < -breakEvenEpsilon) streak += 1;
    // Break-even neither extends nor resets a losing streak.
  }
  return streak;
}

export function evaluateLossStreakAfterClose(
  points: ClosedPnlPoint[],
  settings: LossStreakSettings,
  breakEvenEpsilon = 0,
): LossStreakState {
  const streak = computeLossStreak(points, breakEvenEpsilon);
  const limit = Math.max(1, Math.floor(settings.consecutiveLossLimit));
  const latest = [...points].sort((a, b) => Date.parse(b.closedAt) - Date.parse(a.closedAt))[0];
  if (streak < limit || !latest || !Number.isFinite(Date.parse(latest.closedAt))) {
    return { streak, cooldownUntil: null, triggered: false };
  }
  const minutes = Math.max(1, settings.cooldownMinutes);
  return {
    streak,
    cooldownUntil: new Date(Date.parse(latest.closedAt) + minutes * 60_000).toISOString(),
    triggered: true,
  };
}

export function isLossCooldownActive(cooldownUntil: string | null | undefined, now = new Date()): boolean {
  if (!cooldownUntil) return false;
  const expiry = Date.parse(cooldownUntil);
  return Number.isFinite(expiry) && expiry > now.getTime();
}

import { describe, expect, it } from "vitest";
import { computeLossStreak, evaluateLossStreakAfterClose, isLossCooldownActive } from "./lossStreak";

const at = (minute: number) => `2026-01-01T00:${String(minute).padStart(2, "0")}:00.000Z`;

describe("loss-streak safety", () => {
  it("resets the streak after a profitable close", () => {
    expect(computeLossStreak([
      { pnl: -2, closedAt: at(1) },
      { pnl: -1, closedAt: at(2) },
      { pnl: 0.01, closedAt: at(3) },
      { pnl: -4, closedAt: at(4) },
    ])).toBe(1);
  });

  it("leaves the streak unchanged on break-even, with an optional epsilon", () => {
    expect(computeLossStreak([
      { pnl: -2, closedAt: at(1) },
      { pnl: 0, closedAt: at(2) },
      { pnl: -1, closedAt: at(3) },
    ])).toBe(2);
    expect(computeLossStreak([
      { pnl: -2, closedAt: at(1) },
      { pnl: 0.001, closedAt: at(2) },
      { pnl: -1, closedAt: at(3) },
    ], 0.01)).toBe(2);
  });

  it("starts a cooldown at the configured consecutive loss limit", () => {
    const result = evaluateLossStreakAfterClose([
      { pnl: -1, closedAt: at(1) },
      { pnl: -1, closedAt: at(2) },
      { pnl: -1, closedAt: at(3) },
    ], { consecutiveLossLimit: 3, cooldownMinutes: 120 });
    expect(result).toEqual({
      streak: 3,
      triggered: true,
      cooldownUntil: "2026-01-01T02:03:00.000Z",
    });
  });

  it("does not trigger below the limit and expires strictly at the cooldown timestamp", () => {
    expect(evaluateLossStreakAfterClose([
      { pnl: -1, closedAt: at(1) },
      { pnl: -1, closedAt: at(2) },
    ], { consecutiveLossLimit: 3, cooldownMinutes: 120 }).triggered).toBe(false);
    expect(isLossCooldownActive("2026-01-01T02:00:00.000Z", new Date("2026-01-01T01:59:59.999Z"))).toBe(true);
    expect(isLossCooldownActive("2026-01-01T02:00:00.000Z", new Date("2026-01-01T02:00:00.000Z"))).toBe(false);
    expect(isLossCooldownActive(null)).toBe(false);
  });
});

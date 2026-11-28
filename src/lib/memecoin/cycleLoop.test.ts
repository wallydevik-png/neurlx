import { describe, expect, it, vi } from "vitest";
import { runBoundedCycleLoop } from "./cycleLoop";

describe("bounded memecoin cycle loop", () => {
  it("runs sequential passes until the deadline and aggregates results", async () => {
    let now = 0;
    let active = 0;
    let maxActive = 0;
    const pass = vi.fn(async () => {
      active++;
      maxActive = Math.max(maxActive, active);
      await Promise.resolve();
      active--;
      return { entries: [`e${now}`], exits: [], notes: [`n${now}`], scan: { universe: 10, verdicts: { snipe: 1 } }, scanned: 4 };
    });
    const result = await runBoundedCycleLoop(pass, 9000, 4000, () => now, async (ms) => { now += ms; });
    expect(result.passes).toBe(3);
    expect(result.entries).toEqual(["e0", "e4000", "e8000"]);
    expect(maxActive).toBe(1);
    expect(result.scan?.universe).toBe(10);
  });

  it("stops immediately on a skip reason without another pass", async () => {
    const pass = vi.fn(async () => ({ skipped: "daily_loss_cap", exits: ["managed"], entries: [] }));
    const result = await runBoundedCycleLoop(pass, 100_000, 4000, () => 0, vi.fn());
    expect(result).toMatchObject({ passes: 1, skipped: "daily_loss_cap", exits: ["managed"] });
    expect(pass).toHaveBeenCalledTimes(1);
  });

  it("does not start when the deadline has passed", async () => {
    const pass = vi.fn();
    const result = await runBoundedCycleLoop(pass, 100, 4000, () => 100);
    expect(result.passes).toBe(0);
    expect(pass).not.toHaveBeenCalled();
  });
});

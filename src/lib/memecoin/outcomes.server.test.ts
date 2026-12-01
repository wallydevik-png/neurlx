import { beforeEach, describe, expect, it, vi } from "vitest";
import { recordSignalOutcomes, resolveMemecoinSignalOutcomes, stableRiskFlags } from "./outcomes.server";

const { price } = vi.hoisted(() => ({ price: vi.fn() }));
vi.mock("./scanner.server", () => ({ priceForMint: price }));

function database(rows: Array<Record<string, unknown>>, upserts: unknown[], updates: Record<string, unknown>[]) {
  const query = {
    select() { return query; },
    eq() { return query; },
    order() { return query; },
    async limit() { return { data: rows, error: null }; },
    async upsert(value: unknown) { upserts.push(value); return { error: null }; },
    update(patch: Record<string, unknown>) {
      updates.push(patch);
      return { eq() { return { eq: async () => ({ error: null }) }; } };
    },
  };
  return { from: () => query } as never;
}

describe("forward-test recorder", () => {
  beforeEach(() => price.mockReset().mockResolvedValue(110));

  it("persists snipe/watch signals without trades and normalizes risk categories", () => {
    expect(stableRiskFlags(["Thin liquidity $12,000 — exit risk", "Under 30 minutes old"])).toEqual(["thin_liquidity", "launch_window"]);
  });

  it("creates outcomes only for snipe/watch with a positive reference price", async () => {
    const upserts: unknown[] = [];
    await recordSignalOutcomes(database([], upserts, []), [
      { id: "a", mint: "A", score: 80, verdict: "snipe", price_usd: 1, risk_flags: ["No socials or website attached"] },
      { id: "b", mint: "B", score: 20, verdict: "avoid", price_usd: 1 },
      { id: "c", mint: "C", score: 60, verdict: "watch", price_usd: 0 },
    ]);
    expect(upserts).toEqual([[expect.objectContaining({ signal_id: "a", risk_flags: ["no_socials"] })]]);
  });

  it("fills only horizons inside their sampling grace window", async () => {
    const updates: Record<string, unknown>[] = [];
    const rows = [{
      id: "a", mint: "A", score: 80, entry_reference_price: 100,
      created_at: new Date(Date.now() - 61 * 60_000).toISOString(),
      price_5m: null, price_15m: null, price_60m: null,
    }];
    const result = await resolveMemecoinSignalOutcomes(database(rows, [], updates), Date.now() + 1000);
    expect(result.processed).toBe(1);
    expect(updates).toHaveLength(1);
    expect(updates[0]).toMatchObject({ price_60m: 110, return_60m: 0.1 });
    expect(updates[0]).not.toHaveProperty("price_5m");
    expect(updates[0]).not.toHaveProperty("price_15m");
    expect(updates[0]).not.toHaveProperty("status");
  });

  it("marks unpriceable rows unresolved after the final grace period", async () => {
    price.mockResolvedValueOnce(null);
    const updates: Record<string, unknown>[] = [];
    const rows = [{
      id: "a", mint: "A", score: 60, entry_reference_price: 100,
      created_at: new Date(Date.now() - 71 * 60_000).toISOString(),
      price_5m: null, price_15m: null, price_60m: null,
    }];
    const result = await resolveMemecoinSignalOutcomes(database(rows, [], updates), Date.now() + 1000);
    expect(result.unresolved).toBe(1);
    expect(updates[0]).toMatchObject({ status: "unresolved" });
    expect(rows).toHaveLength(1); // unresolved records are never deleted
  });
});

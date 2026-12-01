import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
  class JupiterQuoteError extends Error {
    constructor(readonly status: number | null, message: string, readonly noRoute = false) { super(message); }
  }
  return { rpc: vi.fn(), quote: vi.fn(), JupiterQuoteError };
});

vi.mock("@/lib/solana/rpc.server", () => ({
  solanaRpc: mocks.rpc,
  isSolanaRpcError: (error: unknown) => typeof error === "object" && error !== null && (error as { infrastructure?: boolean }).infrastructure === true,
}));
vi.mock("./jupiter.server", () => ({
  getQuote: mocks.quote,
  JupiterQuoteError: mocks.JupiterQuoteError,
  SOL_MINT: "So11111111111111111111111111111111111111112",
}));

import { checkMemecoinRug } from "./rugcheck.server";

function mintBase64(): string {
  const data = new Uint8Array(82);
  const view = new DataView(data.buffer);
  view.setUint32(0, 0, true);
  view.setBigUint64(36, 1_000_000n, true);
  data[44] = 6;
  data[45] = 1;
  view.setUint32(46, 0, true);
  return Buffer.from(data).toString("base64");
}

function db(upsert: ReturnType<typeof vi.fn>) {
  const query = {
    select() { return query; },
    eq() { return query; },
    gt() { return query; },
    async maybeSingle() { return { data: null, error: null }; },
    upsert,
  };
  return { from: () => query } as never;
}

const candidate = { mint: "MintAAA", symbol: "AAA", priceUsd: 1, score: 90 } as never;
const settings = {
  rugcheck_enabled: true, rugcheck_top1_max_pct: 20, rugcheck_top10_max_pct: 50,
  rugcheck_roundtrip_loss_max_pct: 25, buy_amount_sol: 0.05, slippage_bps: 100,
} as never;

beforeEach(() => {
  mocks.rpc.mockReset();
  mocks.quote.mockReset();
  mocks.rpc.mockImplementation(async (method: string) => {
    if (method === "getAccountInfo") return { value: { owner: "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA", data: [mintBase64(), "base64"] } };
    if (method === "getTokenLargestAccounts") return { value: [{ address: "holder", amount: "100000" }] };
    if (method === "getTokenSupply") return { value: { amount: "1000000", decimals: 6 } };
    throw new Error(`unexpected ${method}`);
  });
  mocks.quote.mockResolvedValue({ outAmount: "50000000", inAmount: "50000000" });
});

describe("rug-check cache and infrastructure boundaries", () => {
  it("caches a definitive passing result with on-chain and sell-route metrics", async () => {
    const upsert = vi.fn(async () => ({ error: null }));
    const result = await checkMemecoinRug(db(upsert), candidate, settings);
    expect(result).toMatchObject({ passed: true, failures: [] });
    expect(result.metrics).toMatchObject({ mintAuthorityRevoked: true, freezeAuthorityRevoked: true, roundTripLossPct: 0 });
    expect(upsert).toHaveBeenCalledTimes(1);
  });

  it("caches a definitive missing sell route as a rejection", async () => {
    mocks.quote.mockResolvedValueOnce({ outAmount: "50000000", inAmount: "50000000" });
    mocks.quote.mockRejectedValueOnce(new mocks.JupiterQuoteError(404, "no route", true));
    const upsert = vi.fn(async () => ({ error: null }));
    const result = await checkMemecoinRug(db(upsert), candidate, settings);
    expect(result).toMatchObject({ passed: false, failures: ["sell_route_missing"] });
    expect(upsert).toHaveBeenCalledTimes(1);
  });

  it("raises infrastructure failures without caching a token verdict", async () => {
    mocks.rpc.mockRejectedValue({ infrastructure: true, kind: "rate_limited" });
    const upsert = vi.fn(async () => ({ error: null }));
    await expect(checkMemecoinRug(db(upsert), candidate, settings)).rejects.toMatchObject({ infrastructure: true });
    expect(mocks.quote).not.toHaveBeenCalled();
    expect(upsert).not.toHaveBeenCalled();
  });
});

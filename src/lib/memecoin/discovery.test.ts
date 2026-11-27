import { describe, expect, it } from "vitest";
import { geckoTerminalBaseMints, mergeCandidateMints } from "./discovery";

const A = "wAeMSMLUHburbhnb8GhTwn4LbijryVxUABstZ6rpump";
const B = "6sSuLyGhdBXCXd5249quSWDaZFGDJXCqTp5QojiTpump";
const SOL = "So11111111111111111111111111111111111111112";


describe("memecoin discovery", () => {
  it("extracts and deduplicates GeckoTerminal base-token mints", () => {
    expect(geckoTerminalBaseMints({ data: [
      { relationships: { base_token: { data: { id: `solana_${A}` } } } },
      { relationships: { base_token: { data: { id: `solana_${A}` } } } },
      { relationships: { base_token: { data: { id: `solana_${B}` } } } },
    ] })).toEqual([A, B]);
  });

  it("ignores malformed relationships and non-Solana token IDs", () => {
    expect(geckoTerminalBaseMints({ data: [
      { relationships: { base_token: { data: { id: "not-a-mint" } } } },
      { relationships: { base_token: { data: { id: `ethereum_${A}` } } } },
      {},
    ] })).toEqual([]);
    expect(geckoTerminalBaseMints({})).toEqual([]);
  });

  it("merges live and feed candidates without duplicates", () => {
    expect(mergeCandidateMints([A, B], [B, SOL], ["bad"])).toEqual([A, B, SOL]);
  });
});

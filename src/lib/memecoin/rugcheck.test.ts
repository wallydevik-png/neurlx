import { describe, expect, it } from "vitest";
import { blockedToken2022Extensions, computeHolderConcentration, parseMintAccount } from "./rugcheck";

function mint({ mintAuthority = false, freezeAuthority = false, supply = 1_000_000n } = {}) {
  const data = new Uint8Array(82);
  const view = new DataView(data.buffer);
  view.setUint32(0, mintAuthority ? 1 : 0, true);
  view.setBigUint64(36, supply, true);
  data[44] = 6;
  data[45] = 1;
  view.setUint32(46, freezeAuthority ? 1 : 0, true);
  if (mintAuthority) data.fill(7, 4, 36);
  if (freezeAuthority) data.fill(9, 50, 82);
  return data;
}

function withExtensions(...types: number[]) {
  const base = mint();
  const entries = types.map((type) => {
    const entry = new Uint8Array(6);
    const view = new DataView(entry.buffer);
    view.setUint16(0, type, true);
    view.setUint16(2, 2, true);
    return entry;
  });
  const data = new Uint8Array(83 + entries.length * 6);
  data.set(base);
  data[82] = 1;
  entries.forEach((entry, index) => data.set(entry, 83 + index * 6));
  return data;
}

describe("rug-check parsing", () => {
  it("reads revoked mint and freeze authorities", () => {
    expect(parseMintAccount(mint())).toMatchObject({ mintAuthority: null, freezeAuthority: null, initialized: true });
  });

  it("detects non-null mint and freeze authorities", () => {
    const parsed = parseMintAccount(mint({ mintAuthority: true, freezeAuthority: true }));
    expect(parsed.mintAuthority).not.toBeNull();
    expect(parsed.freezeAuthority).not.toBeNull();
  });

  it("detects all blocked Token-2022 extensions", () => {
    expect(blockedToken2022Extensions(withExtensions(1, 9, 12))).toEqual([
      "transfer_fee", "non_transferable", "permanent_delegate",
    ]);
    expect(blockedToken2022Extensions(withExtensions(3, 18))).toEqual([]);
  });

  it("computes top-one and top-ten shares while excluding pool vaults", () => {
    const result = computeHolderConcentration([
      { address: "pool", amount: "500" },
      { address: "a", amount: "100" },
      { address: "b", amount: "50" },
      { address: "c", amount: "25" },
    ], "1000", new Set(["pool"]));
    expect(result).toEqual({ top1Share: 0.1, top10Share: 0.175, consideredAccounts: 3 });
  });

  it("fails closed for an invalid zero supply", () => {
    expect(computeHolderConcentration([], "0")).toEqual({ top1Share: 1, top10Share: 1, consideredAccounts: 0 });
  });
});

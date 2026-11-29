import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { submitSignedTransaction } from "./rpc.server";

const original = {
  rpc: process.env["SOLANA_RPC_URL"],
  privateRpc: process.env["SOLANA_PRIVATE_RPC_URL"],
  privateKey: process.env["SOLANA_PRIVATE_RPC_API_KEY"],
  env: process.env["NODE_ENV"],
};
const SIGNED_BYTES = "already-inspected-and-signed-base64";

beforeEach(() => {
  process.env["SOLANA_RPC_URL"] = "https://rpc.test/?api-key=standard-secret";
  process.env["NODE_ENV"] = "production";
  delete process.env["SOLANA_PRIVATE_RPC_URL"];
  delete process.env["SOLANA_PRIVATE_RPC_API_KEY"];
});

afterEach(() => {
  if (original.rpc === undefined) delete process.env["SOLANA_RPC_URL"]; else process.env["SOLANA_RPC_URL"] = original.rpc;
  if (original.privateRpc === undefined) delete process.env["SOLANA_PRIVATE_RPC_URL"]; else process.env["SOLANA_PRIVATE_RPC_URL"] = original.privateRpc;
  if (original.privateKey === undefined) delete process.env["SOLANA_PRIVATE_RPC_API_KEY"]; else process.env["SOLANA_PRIVATE_RPC_API_KEY"] = original.privateKey;
  process.env["NODE_ENV"] = original.env ?? "test";
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("private signed-transaction routing", () => {
  it("submits the exact guarded bytes privately without rebuilding them", async () => {
    process.env["SOLANA_PRIVATE_RPC_URL"] = "https://private.test/?api-key=private-secret";
    process.env["SOLANA_PRIVATE_RPC_API_KEY"] = "private-secret";
    let requestBody = "";
    const fetchSpy = vi.fn(async (_input: unknown, init?: RequestInit) => {
      requestBody = String(init?.body);
      return Response.json({ result: "private-signature" });
    });
    vi.stubGlobal("fetch", fetchSpy);
    const result = await submitSignedTransaction(SIGNED_BYTES, "private", 1000);
    expect(result).toEqual({ signature: "private-signature", route: "private" });
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(requestBody).toContain(SIGNED_BYTES);
    expect(requestBody).toBe(JSON.stringify({
      jsonrpc: "2.0", id: 1, method: "sendTransaction",
      params: [SIGNED_BYTES, { encoding: "base64", maxRetries: 3, preflightCommitment: "confirmed" }],
    }));
  });

  it("falls back to standard with identical signed bytes on private failure", async () => {
    process.env["SOLANA_PRIVATE_RPC_URL"] = "https://private.test";
    const bodies: string[] = [];
    const fetchSpy = vi.fn(async (_url: unknown, init?: RequestInit) => {
      bodies.push(String(init?.body));
      if (bodies.length === 1) return new Response("unavailable", { status: 503 });
      return Response.json({ result: "standard-signature" });
    });
    vi.stubGlobal("fetch", fetchSpy);
    const result = await submitSignedTransaction(SIGNED_BYTES, "private");
    expect(result).toMatchObject({ signature: "standard-signature", route: "standard" });
    expect(bodies).toHaveLength(2);
    expect(bodies[0]).toBe(bodies[1]);
  });

  it("uses standard only when private is unconfigured or mode is standard", async () => {
    const urls: unknown[] = [];
    const fetchSpy = vi.fn(async (input: unknown) => {
      urls.push(input);
      return Response.json({ result: "standard-signature" });
    });
    vi.stubGlobal("fetch", fetchSpy);
    expect((await submitSignedTransaction(SIGNED_BYTES, "private")).route).toBe("standard");
    expect((await submitSignedTransaction(SIGNED_BYTES, "standard")).route).toBe("standard");
    expect(fetchSpy).toHaveBeenCalledTimes(2);
    expect(String(urls[0])).not.toContain("private.test");
  });

  it("rejects an invalid tip cap without sending anything", async () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    await expect(submitSignedTransaction(SIGNED_BYTES, "private", -1)).rejects.toThrow(/nonnegative/);
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});

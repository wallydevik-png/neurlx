import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import {
  solanaRpcEndpoints, solanaRpc, solanaRpcVia, assertSolanaRpcConfigured,
  isSolanaRpcConfigured, isSolanaRpcError, safeEndpointLabel, rpcHealth,
  SolanaRpcError,
} from "./rpc.server";

const KEYED = "https://mainnet.helius-rpc.com/?api-key=super-secret-key";
const original = { url: process.env["SOLANA_RPC_URL"], env: process.env["NODE_ENV"] };

function setEnv(url: string | undefined, nodeEnv: string) {
  if (url === undefined) delete process.env["SOLANA_RPC_URL"];
  else process.env["SOLANA_RPC_URL"] = url;
  process.env["NODE_ENV"] = nodeEnv;
}

afterEach(() => {
  setEnv(original.url, original.env ?? "test");
  vi.unstubAllGlobals();
});

describe("endpoint resolution", () => {
  it("uses only the configured endpoint when set", () => {
    setEnv(KEYED, "production");
    expect(solanaRpcEndpoints()).toEqual([KEYED]);
    expect(isSolanaRpcConfigured()).toBe(true);
  });

  it("has NO public fallback in production when unconfigured", () => {
    setEnv(undefined, "production");
    expect(solanaRpcEndpoints()).toEqual([]);
    expect(isSolanaRpcConfigured()).toBe(false);
  });

  it("treats a blank value as unconfigured", () => {
    setEnv("   ", "production");
    expect(solanaRpcEndpoints()).toEqual([]);
  });

  it("allows public nodes only outside production", () => {
    setEnv(undefined, "development");
    const eps = solanaRpcEndpoints();
    expect(eps.length).toBeGreaterThan(0);
    expect(eps.every(e => !e.includes("api-key"))).toBe(true);
  });
});

describe("fail-safe behaviour", () => {
  it("assertSolanaRpcConfigured throws an infrastructure error when missing", () => {
    setEnv(undefined, "production");
    try {
      assertSolanaRpcConfigured("getBalance");
      throw new Error("should have thrown");
    } catch (e) {
      expect(isSolanaRpcError(e)).toBe(true);
      expect((e as SolanaRpcError).kind).toBe("unconfigured");
    }
  });

  it("production reads fail loudly instead of hitting a public node", async () => {
    setEnv(undefined, "production");
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    await expect(solanaRpc("getBalance", ["addr"])).rejects.toThrow(/not configured/i);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("money-moving methods require the configured endpoint in every environment", async () => {
    setEnv(undefined, "development");
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    for (const method of ["sendTransaction", "simulateTransaction"]) {
      await expect(solanaRpc(method, [])).rejects.toThrow(/not configured/i);
    }
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("never pretends a chain operation succeeded when the RPC refuses", async () => {
    setEnv(KEYED, "production");
    vi.stubGlobal("fetch", vi.fn(async () => new Response("nope", { status: 429 })));
    await expect(solanaRpc("getBalance", ["addr"])).rejects.toMatchObject({
      infrastructure: true, kind: "rate_limited",
    });
  });

  it("classifies unreachable endpoints as infrastructure, not signal rejection", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => { throw new Error("connect ECONNREFUSED"); }));
    await expect(solanaRpcVia(["http://rpc.invalid"], "getBalance", [])).rejects.toMatchObject({
      infrastructure: true, kind: "unavailable",
    });
  });

  it("surfaces chain-level JSON-RPC errors as ordinary errors", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ error: { message: "Invalid param" } })));
    const err = await solanaRpcVia(["http://rpc.test"], "getBalance", []).catch(e => e);
    expect(isSolanaRpcError(err)).toBe(false);
    expect(String(err)).toMatch(/Invalid param/);
  });

  it("returns results from the configured endpoint", async () => {
    setEnv(KEYED, "production");
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ result: { value: 42 } })));
    await expect(solanaRpc<{ value: number }>("getBalance", ["a"])).resolves.toEqual({ value: 42 });
  });
});

describe("secret hygiene and diagnostics", () => {
  it("labels endpoints by host only, never the API key", () => {
    expect(safeEndpointLabel(KEYED)).toBe("mainnet.helius-rpc.com");
    expect(safeEndpointLabel(KEYED)).not.toMatch(/super-secret-key/);
  });

  it("health output never contains the URL or key", () => {
    setEnv(KEYED, "production");
    const health = rpcHealth();
    expect(health.configured).toBe(true);
    expect(JSON.stringify(health)).not.toMatch(/api-key|super-secret-key/);
  });

  it("logs latency and failures without secrets", async () => {
    setEnv(KEYED, "production");
    const errs: string[] = [];
    const spy = vi.spyOn(console, "error").mockImplementation((...a) => { errs.push(a.join(" ")); });
    vi.stubGlobal("fetch", vi.fn(async () => new Response("", { status: 503 })));
    await solanaRpc("getBalance", ["a"]).catch(() => undefined);
    spy.mockRestore();
    expect(errs.join("\n")).toMatch(/mainnet\.helius-rpc\.com/);
    expect(errs.join("\n")).toMatch(/ms/);
    expect(errs.join("\n")).not.toMatch(/api-key/);
  });
});

describe("client bundle safety", () => {
  it("the RPC module is server-only by filename convention", async () => {
    const fs = await import("node:fs/promises");
    const src = await fs.readFile("src/lib/solana/rpc.server.ts", "utf8");
    expect(src).not.toMatch(/import\.meta\.env/);
    expect(src).toMatch(/process\.env\["SOLANA_RPC_URL"\]/);
  });

  it("no client-visible code references SOLANA_RPC_URL", async () => {
    const fs = await import("node:fs/promises");
    async function walk(dir: string): Promise<string[]> {
      const out: string[] = [];
      for (const e of await fs.readdir(dir, { withFileTypes: true })) {
        const p = `${dir}/${e.name}`;
        if (e.isDirectory()) out.push(...await walk(p));
        else if (/\.(ts|tsx)$/.test(e.name)) out.push(p);
      }
      return out;
    }
    const offenders: string[] = [];
    for (const file of await walk("src")) {
      if (/\.server\.ts$|\.test\.ts$/.test(file)) continue;
      const src = await fs.readFile(file, "utf8");
      if (src.includes("SOLANA_RPC_URL")) offenders.push(file);
    }
    expect(offenders).toEqual([]);
  });
});

beforeEach(() => { setEnv(original.url, original.env ?? "test"); });

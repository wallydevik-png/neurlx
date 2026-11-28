// The single authoritative Solana RPC path for the production backend.
//
// Every server-side chain operation (balances, token accounts, deposit
// scanning, simulation, submission, confirmation polling, signature lookups,
// reservation/funding checks) goes through here.
//
// Rules enforced in this file:
//   * The endpoint comes from the server-only SOLANA_RPC_URL secret. It is read
//     inside functions (never at module scope) and never returned to a caller,
//     never logged, and never referenced from browser code.
//   * In production there is NO public-endpoint fallback. An unconfigured or
//     unreachable RPC is an infrastructure failure, surfaced as such, rather
//     than a silent downgrade to a rate-limited public node.
//   * Money-moving methods (simulate/send) always require the configured
//     endpoint, in every environment.

/** Methods that move or authorise value; never allowed on a public fallback. */
const MONEY_MOVING = new Set(["sendTransaction", "simulateTransaction"]);

const PUBLIC_FALLBACKS = [
  "https://solana-rpc.publicnode.com",
  "https://api.mainnet-beta.solana.com",
  "https://solana.api.onfinality.io/public",
];

export type RpcFailureKind =
  | "unconfigured"
  | "unavailable"
  | "rate_limited"
  | "timeout"
  | "confirmation_failed";

/**
 * An infrastructure failure. Callers must treat this as "we could not talk to
 * the chain", never as a trading-signal rejection.
 */
export class SolanaRpcError extends Error {
  readonly infrastructure = true;
  readonly kind: RpcFailureKind;
  constructor(kind: RpcFailureKind, message: string) {
    super(message);
    this.name = "SolanaRpcError";
    this.kind = kind;
  }
}

export function isSolanaRpcError(e: unknown): e is SolanaRpcError {
  return e instanceof SolanaRpcError
    || (typeof e === "object" && e !== null && (e as { infrastructure?: unknown }).infrastructure === true);
}

export function configuredRpcUrl(): string | null {
  const raw = process.env["SOLANA_RPC_URL"];
  return raw && raw.trim() ? raw.trim() : null;
}

export function isProductionRuntime(): boolean {
  return process.env["NODE_ENV"] === "production";
}

export function isSolanaRpcConfigured(): boolean {
  return configuredRpcUrl() !== null;
}

/** Host only — the API key lives in the query string and must never be logged. */
export function safeEndpointLabel(url: string): string {
  try { return new URL(url).host; } catch { return "invalid-endpoint"; }
}

/**
 * Endpoints to try, in order. The configured endpoint is authoritative; public
 * nodes are a development-only convenience and are never used in production.
 */
export function solanaRpcEndpoints(): string[] {
  const configured = configuredRpcUrl();
  if (configured) return [configured];
  if (isProductionRuntime()) return [];
  return [...PUBLIC_FALLBACKS];
}

/** Throw a clear infrastructure error when production has no dedicated RPC. */
export function assertSolanaRpcConfigured(operation: string): void {
  if (isSolanaRpcConfigured()) return;
  throw new SolanaRpcError(
    "unconfigured",
    `Solana RPC is not configured (SOLANA_RPC_URL missing) — refusing to run "${operation}" against a public endpoint.`,
  );
}

export interface RpcDiagnostic {
  method: string;
  endpoint: string;
  ok: boolean;
  latencyMs: number;
  status?: number;
  kind?: RpcFailureKind;
}

const recent: RpcDiagnostic[] = [];

function record(d: RpcDiagnostic): void {
  recent.push(d);
  if (recent.length > 100) recent.shift();
  const line = `[solana-rpc] ${d.method} via ${d.endpoint} ${d.ok ? "ok" : `FAIL(${d.kind ?? "unavailable"}${d.status ? ` ${d.status}` : ""})`} ${d.latencyMs}ms`;
  if (d.ok) console.info(line); else console.error(line);
}

export function rpcHealth(): {
  configured: boolean;
  production: boolean;
  endpoint: string | null;
  recent: RpcDiagnostic[];
} {
  const configured = configuredRpcUrl();
  return {
    configured: configured !== null,
    production: isProductionRuntime(),
    endpoint: configured ? safeEndpointLabel(configured) : null,
    recent: recent.slice(-20),
  };
}

function classify(status: number): RpcFailureKind {
  if (status === 429) return "rate_limited";
  if (status === 408 || status === 504) return "timeout";
  return "unavailable";
}

/**
 * Perform a JSON-RPC call across the supplied endpoints.
 *
 * A JSON-RPC error body is an answer from the chain and is rethrown as a plain
 * Error. Transport-level refusals are `SolanaRpcError` (infrastructure).
 */
export async function solanaRpcVia<T>(
  endpoints: string[], method: string, params: unknown[], timeoutMs = 20_000,
): Promise<T> {
  if (MONEY_MOVING.has(method)) assertSolanaRpcConfigured(method);
  if (!endpoints.length) {
    throw new SolanaRpcError(
      "unconfigured",
      `Solana RPC is not configured (SOLANA_RPC_URL missing) — cannot run "${method}".`,
    );
  }

  const failures: string[] = [];
  let lastKind: RpcFailureKind = "unavailable";

  for (const url of endpoints) {
    const label = safeEndpointLabel(url);
    const started = Date.now();
    let res: Response;
    try {
      res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch (e) {
      const aborted = e instanceof Error && /abort|timeout/i.test(e.message);
      lastKind = aborted ? "timeout" : "unavailable";
      record({ method, endpoint: label, ok: false, latencyMs: Date.now() - started, kind: lastKind });
      failures.push(`${label}: ${aborted ? "timeout" : "unreachable"}`);
      continue;
    }
    if (!res.ok) {
      lastKind = classify(res.status);
      record({ method, endpoint: label, ok: false, latencyMs: Date.now() - started, status: res.status, kind: lastKind });
      failures.push(`${label}: HTTP ${res.status}`);
      continue;
    }
    const json = await res.json() as { result?: T; error?: { message: string } };
    record({ method, endpoint: label, ok: !json.error, latencyMs: Date.now() - started, status: res.status });
    if (json.error) throw new Error(`Solana RPC ${method}: ${json.error.message}`);
    return json.result as T;
  }

  throw new SolanaRpcError(lastKind, `Solana RPC ${method} unavailable (${failures.join("; ")})`);
}

/** Standard call using the authoritative endpoint list. */
export async function solanaRpc<T>(method: string, params: unknown[], timeoutMs?: number): Promise<T> {
  return solanaRpcVia<T>(solanaRpcEndpoints(), method, params, timeoutMs);
}

export type SubmissionMode = "standard" | "private";

/**
 * Submit the already-inspected and signed transaction bytes. Private mode is a
 * transport choice only; no transaction is rebuilt, tipped, or re-signed here.
 * Any private transport failure falls back to the authoritative standard RPC.
 */
export async function submitSignedTransaction(
  encodedTransaction: string,
  mode: SubmissionMode = "standard",
  maxTipLamports = 0,
): Promise<{ signature: string; route: SubmissionMode; fallbackReason?: string }> {
  if (!Number.isFinite(maxTipLamports) || maxTipLamports < 0) throw new Error("Private tip cap must be nonnegative");
  const params = [encodedTransaction, { encoding: "base64", maxRetries: 3, preflightCommitment: "confirmed" }];
  const standard = async () => solanaRpc<string>("sendTransaction", params);
  if (mode === "standard") return { signature: await standard(), route: "standard" };

  const endpoint = process.env["SOLANA_PRIVATE_RPC_URL"]?.trim();
  const apiKey = process.env["SOLANA_PRIVATE_RPC_API_KEY"]?.trim();
  if (!endpoint) return { signature: await standard(), route: "standard", fallbackReason: "private_rpc_unconfigured" };

  const label = safeEndpointLabel(endpoint);
  const started = Date.now();
  try {
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (apiKey) {
      headers.Authorization = `Bearer ${apiKey}`;
      headers["x-api-key"] = apiKey;
    }
    const response = await fetch(endpoint, {
      method: "POST",
      headers,
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "sendTransaction", params }),
      signal: AbortSignal.timeout(8_000),
    });
    const json = await response.json() as { result?: string; error?: { message?: string } };
    if (!response.ok || json.error || !json.result) throw new Error(json.error?.message ?? `HTTP ${response.status}`);
    record({ method: "sendTransaction.private", endpoint: label, ok: true, latencyMs: Date.now() - started, status: response.status });
    return { signature: json.result, route: "private" };
  } catch (error) {
    const kind = error instanceof Error && /abort|timeout/i.test(error.message) ? "timeout" : "unavailable";
    record({ method: "sendTransaction.private", endpoint: label, ok: false, latencyMs: Date.now() - started, kind });
    return { signature: await standard(), route: "standard", fallbackReason: `private_rpc_${kind}` };
  }
}

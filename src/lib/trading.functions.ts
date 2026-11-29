// All trading + connections server functions. Client-safe module — server
// handler bodies are stripped from the browser bundle.
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

// ---------- read helpers ----------

export const getDashboard = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const [acct, openPos, closedPos, settings, conns] = await Promise.all([
      supabase.from("paper_accounts").select("*").eq("user_id", userId).maybeSingle(),
      supabase.from("positions").select("*").eq("user_id", userId).eq("status", "open"),
      supabase.from("positions").select("realized_pnl,closed_at").eq("user_id", userId).eq("status", "closed"),
      supabase.from("automation_settings").select("*").eq("user_id", userId).maybeSingle(),
      supabase.from("exchange_connections").select("id,label,connector_id,status,health,trading_enabled").eq("user_id", userId),
    ]);
    const realized = (closedPos.data ?? []).reduce((s, r) => s + Number(r.realized_pnl ?? 0), 0);
    const wins = (closedPos.data ?? []).filter(p => Number(p.realized_pnl) > 0).length;
    const total = (closedPos.data ?? []).length;
    return {
      account: acct.data,
      openPositions: openPos.data ?? [],
      settings: settings.data,
      connections: conns.data ?? [],
      metrics: {
        realizedPnl: realized,
        openCount: openPos.data?.length ?? 0,
        totalClosed: total,
        winRate: total > 0 ? wins / total : 0,
      },
    };
  });

export const listConnections = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { decryptJSON } = await import("@/lib/crypto.server");
    const [{ data, error }, { data: settings }] = await Promise.all([
      context.supabase.from("exchange_connections").select("*")
        .eq("user_id", context.userId).order("created_at", { ascending: false }),
      context.supabase.from("automation_settings")
        .select("mode,autonomous_live_enabled,autonomous_default_connection_id,autonomous_last_run_at,kill_switch_active,live_kill_reason,live_kill_until")
        .eq("user_id", context.userId).maybeSingle(),
    ]);
    if (error) throw error;
    const rows = await Promise.all((data ?? []).map(async (c) => {
      const safe = { ...c };
      delete (safe as { credential_ciphertext?: unknown }).credential_ciphertext;
      let bybitGatewayConfigured = false;
      if (c.connector_id === "bybit" && c.credential_ciphertext) {
        try {
          const creds = await decryptJSON<Record<string, string>>(c.credential_ciphertext);
          bybitGatewayConfigured = Boolean(
            creds.regionalGatewayUrl || creds.gatewayUrl || process.env.BYBIT_REGIONAL_GATEWAY_URL,
          );
        } catch {
          bybitGatewayConfigured = false;
        }
      }
      return {
        ...safe,
        bybit_gateway_configured: bybitGatewayConfigured,
        autopilot_blocked_reason:
          settings?.autonomous_default_connection_id === c.id
          && settings?.live_kill_until
          && new Date(settings.live_kill_until) > new Date()
          && !(c.connector_id === "bybit" && bybitGatewayConfigured)
            ? settings.live_kill_reason
            : null,
        autopilot_on:
          settings?.mode === "autonomous"
          && !!settings?.autonomous_live_enabled
          && !settings?.kill_switch_active
          && (!settings?.live_kill_until || new Date(settings.live_kill_until) <= new Date())
          && settings?.autonomous_default_connection_id === c.id,
      };
    }));
    return rows;
  });

export const listPositions = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data } = await context.supabase.from("positions").select("*")
      .eq("user_id", context.userId).order("opened_at", { ascending: false });
    // Attach live quotes for open positions.
    const { createPaperConnector } = await import("@/lib/connectors/paper.server");
    const paper = createPaperConnector();
    const withPrices = await Promise.all((data ?? []).map(async (p) => {
      if (p.status !== "open") return { ...p, currentPrice: null, unrealized: 0 };
      const q = await paper.getQuote(p.symbol);
      const dir = p.side === "long" ? 1 : -1;
      const unrealized = (q.mid - Number(p.avg_entry)) * dir * Number(p.qty);
      return { ...p, currentPrice: q.mid, unrealized };
    }));
    return withPrices;
  });

export const listOrders = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data } = await context.supabase.from("orders").select("*")
      .eq("user_id", context.userId).order("created_at", { ascending: false }).limit(200);
    return data ?? [];
  });

export const listTradeDebates = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data } = await context.supabase.from("trade_debates").select("*")
      .eq("user_id", context.userId).order("created_at", { ascending: false }).limit(100);
    return data ?? [];
  });

export const listSignals = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data } = await context.supabase.from("signals").select("*")
      .eq("user_id", context.userId).order("created_at", { ascending: false }).limit(50);
    return data ?? [];
  });

export const getSettings = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data } = await context.supabase.from("automation_settings").select("*")
      .eq("user_id", context.userId).maybeSingle();
    return data;
  });

export const getProfile = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data } = await context.supabase.from("profiles").select("*")
      .eq("id", context.userId).maybeSingle();
    return data;
  });

// Aggregate live-account balances across all connected live venues so the
// dashboard can switch between Demo (paper $100k) and Live mode.
export const getLiveEquity = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const { data: conns } = await supabase.from("exchange_connections")
      .select("id,label,connector_id,status,trading_enabled")
      .eq("user_id", userId).eq("status", "connected");
    const live = (conns ?? []).filter(c => c.connector_id !== "paper");
    if (live.length === 0) return { totalUsd: 0, accounts: [] as Array<{ id: string; label: string; connector: string; usd: number; error?: string }> };

    const { decryptJSON } = await import("@/lib/crypto.server");
    const { createConnector } = await import("@/lib/connectors/factory.server");
    const accounts: Array<{ id: string; label: string; connector: string; usd: number; error?: string }> = [];
    let totalUsd = 0;

    // Fetch a live price map for converting non-stable crypto balances,
    // preferring the user's connected MetaTrader account's real feed over
    // the synthetic fallback.
    const { fetchLastPrice } = await import("@/lib/marketdata/service.server");
    const priceMap = new Map<string, number>();
    for (const s of ["USD", "USDT", "USDC", "DAI", "BUSD", "FDUSD"]) priceMap.set(s, 1);

    const ensureUsdPrice = async (asset: string) => {
      const cur = asset.toUpperCase();
      if (priceMap.has(cur)) return priceMap.get(cur) ?? 0;
      try {
        const px = await fetchLastPrice(`${cur}-USD`, userId, supabase);
        if (px > 0) priceMap.set(cur, px);
        return px > 0 ? px : 0;
      } catch {
        return 0;
      }
    };

    for (const c of live) {
      try {
        const { data: row } = await supabase.from("exchange_connections")
          .select("credential_ciphertext").eq("id", c.id).maybeSingle();
        const creds = row?.credential_ciphertext
          ? await decryptJSON<Record<string, string>>(row.credential_ciphertext)
          : {};
        const connector = createConnector(c.connector_id, creds, { supabase, userId, connectionId: c.id });
        const balances = await connector.getBalances();
        let usd = 0;
        for (const b of balances as Array<{ currency: string; total?: number | null }>) {
          const cur = b.currency.toUpperCase();
          const amt = Number(b.total ?? 0);
          if (!amt) continue;
          const px = await ensureUsdPrice(cur);
          if (px) usd += amt * px;
        }
        accounts.push({ id: c.id, label: c.label, connector: c.connector_id, usd });
        totalUsd += usd;
      } catch (e) {
        accounts.push({ id: c.id, label: c.label, connector: c.connector_id, usd: 0, error: e instanceof Error ? e.message : "unavailable" });
      }
    }
    return { totalUsd, accounts };
  });

// ---------- mutations ----------


const AddConnectionSchema = z.object({
  connectorId: z.string().min(1),
  label: z.string().min(1).max(80),
  credentials: z.record(z.string()).default({}),
  tradingEnabled: z.boolean().default(false),
  // Universal Broker Hub extensions — all optional so paper/legacy flows keep working.
  brokerCategory: z.enum(["crypto", "forex_cfd", "stocks_multi"]).optional(),
  authMethod: z.enum(["oauth", "api_key", "metatrader", "sdk", "paper"]).optional(),
  brokerServer: z.string().max(120).optional(),
  accountNumber: z.string().max(80).optional(),
});

export const addConnection = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => AddConnectionSchema.parse(d))
  .handler(async ({ data, context }) => {
    const { encryptJSON } = await import("@/lib/crypto.server");
    const { getBroker } = await import("@/lib/connectors/brokerRegistry");
    const broker = getBroker(data.connectorId);
    if (!broker) throw new Error(`Broker "${data.connectorId}" is not registered.`);

    // Hard security rule — reject any credential payload that even hints at
    // withdrawal permissions. Live permission scanning happens in
    // scanConnectionPermissions once the connector is first-class.
    const credKeys = Object.keys(data.credentials).map(k => k.toLowerCase());
    if (credKeys.some(k => k.includes("withdraw"))) {
      throw new Error("NeurlX never accepts credentials with withdrawal permissions. Regenerate the API key without withdrawal rights.");
    }

    // For MetaTrader connections the wizard collects login/password/server in
    // dedicated fields — mirror them into `credentials` so the MT connector
    // can auto-provision the MetaApi account. Never store the plain password
    // outside the encrypted credential blob.
    const authMethod = data.authMethod ?? broker.authMethod;
    const credsForStorage: Record<string, string> = { ...data.credentials };
    if (authMethod === "metatrader") {
      if (data.accountNumber && !credsForStorage.login) credsForStorage.login = data.accountNumber;
      if (data.brokerServer && !credsForStorage.server) credsForStorage.server = data.brokerServer;
    }

    let ciphertext: string | null = null;
    try {
      ciphertext = Object.keys(credsForStorage).length
        ? await encryptJSON(credsForStorage)
        : null;
    } catch (error) {
      const message = error instanceof Error ? error.message : "credential encryption failed";
      throw new Error(`Could not secure credentials: ${message}`);
    }

    // MT connections can trade live once the MetaApi account is provisioned;
    // paper is always tradable. Everything else stays read-only until the
    // user explicitly upgrades on the Connected Accounts page.
    const tradingEnabled = data.connectorId === "paper"
      ? data.tradingEnabled
      : authMethod === "metatrader"
        ? Boolean(credsForStorage.password || credsForStorage.metaApiToken)
        : false;

    const { data: row, error } = await context.supabase.from("exchange_connections").insert({
      user_id: context.userId,
      connector_id: data.connectorId,
      label: data.label,
      status: "connected",
      health: broker.implemented ? "healthy" : "pending",
      read_enabled: true,
      trading_enabled: tradingEnabled,
      credential_ciphertext: ciphertext,
      last_sync_at: new Date().toISOString(),
      broker_category: data.brokerCategory ?? broker.category,
      auth_method: authMethod,
      broker_server: data.brokerServer ?? null,
      account_number: data.accountNumber ?? null,
      permissions_snapshot: {
        declared: {
          reading: true,
          trading: tradingEnabled,
          withdrawals: false,
        },
      },
    }).select().single();

    if (error) throw new Error(error.message);
    await context.supabase.from("audit_log").insert({
      user_id: context.userId, action: "connection.add",
      entity: "exchange_connections", entity_id: row.id,
      payload: {
        connectorId: data.connectorId, label: data.label,
        authMethod: data.authMethod ?? broker.authMethod,
        brokerCategory: data.brokerCategory ?? broker.category,
      },
    });
    return row;
  });

export const disconnectConnection = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("exchange_connections")
      .update({ status: "disconnected", trading_enabled: false, credential_ciphertext: null, health: "unknown" })
      .eq("id", data.id).eq("user_id", context.userId);
    if (error) throw error;
    await context.supabase.from("audit_log").insert({
      user_id: context.userId, action: "connection.disconnect",
      entity: "exchange_connections", entity_id: data.id, payload: {},
    });
    return { ok: true };
  });

const UpdateRegionalGatewaySchema = z.object({
  id: z.string().uuid(),
  regionalGatewayUrl: z.string().trim().max(300).default(""),
  regionalGatewaySecret: z.string().max(300).optional(),
}).refine(
  d => d.regionalGatewayUrl === "" || d.regionalGatewayUrl.startsWith("https://"),
  { path: ["regionalGatewayUrl"], message: "Gateway URL must start with https://" },
);

export const updateRegionalGateway = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => UpdateRegionalGatewaySchema.parse(d))
  .handler(async ({ data, context }) => {
    const { data: conn } = await context.supabase.from("exchange_connections")
      .select("id,label,connector_id,credential_ciphertext")
      .eq("id", data.id).eq("user_id", context.userId).maybeSingle();
    if (!conn) throw new Error("Connection not found");
    if (conn.connector_id !== "bybit") {
      throw new Error("Regional gateway routing is only needed for Bybit connections.");
    }
    const { decryptJSON, encryptJSON } = await import("@/lib/crypto.server");
    const creds = conn.credential_ciphertext
      ? await decryptJSON<Record<string, string>>(conn.credential_ciphertext)
      : {};

    if (data.regionalGatewayUrl) {
      creds.regionalGatewayUrl = data.regionalGatewayUrl;
      if (data.regionalGatewaySecret !== undefined && data.regionalGatewaySecret.trim() !== "") {
        creds.regionalGatewaySecret = data.regionalGatewaySecret.trim();
      }
    } else {
      delete creds.regionalGatewayUrl;
      delete creds.gatewayUrl;
      delete creds.regionalGatewaySecret;
      delete creds.gatewaySecret;
    }

    const ciphertext = Object.keys(creds).length ? await encryptJSON(creds) : null;
    await context.supabase.from("exchange_connections").update({
      credential_ciphertext: ciphertext,
      health: data.regionalGatewayUrl ? "warning" : "unknown",
      last_error: null,
      last_sync_at: new Date().toISOString(),
    }).eq("id", data.id).eq("user_id", context.userId);
    if (data.regionalGatewayUrl) {
      await context.supabase.from("automation_settings").update({
        live_kill_until: null,
        live_kill_reason: null,
      }).eq("user_id", context.userId).eq("autonomous_default_connection_id", data.id);
    }
    await context.supabase.from("audit_log").insert({
      user_id: context.userId,
      action: data.regionalGatewayUrl ? "connection.gateway.update" : "connection.gateway.clear",
      entity: "exchange_connections",
      entity_id: data.id,
      payload: { connectorId: conn.connector_id, label: conn.label, gatewayConfigured: Boolean(data.regionalGatewayUrl) },
    });
    return { ok: true, gatewayConfigured: Boolean(data.regionalGatewayUrl) };
  });

export const setPermissions = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({
    id: z.string().uuid(),
    tradingEnabled: z.boolean(),
  }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: conn } = await context.supabase.from("exchange_connections")
      .select("connector_id,permission_scan,withdrawal_detected,status").eq("id", data.id).eq("user_id", context.userId).maybeSingle();
    if (!conn) throw new Error("Connection not found");
    if (data.tradingEnabled && conn.connector_id !== "paper") {
      if (conn.status !== "connected") throw new Error("Connect this account before enabling trading.");
      const scan = conn.permission_scan as { can_read?: boolean; can_trade?: boolean } | null;
      if (!scan) throw new Error("Run Manage live trading → Scan permissions before enabling live trading.");
      if (!scan.can_read || !scan.can_trade) throw new Error("API key must have read and trade permissions enabled.");
      if (conn.withdrawal_detected) throw new Error("Withdrawal permission detected. Recreate the API key without withdrawals, then re-scan.");
    }
    await context.supabase.from("exchange_connections")
      .update({ trading_enabled: data.tradingEnabled })
      .eq("id", data.id).eq("user_id", context.userId);
    await context.supabase.from("audit_log").insert({
      user_id: context.userId, action: "connection.permission.change",
      entity: "exchange_connections", entity_id: data.id,
      payload: { tradingEnabled: data.tradingEnabled },
    });
    return { ok: true };
  });

const SettingsSchema = z.object({
  mode: z.enum(["manual", "assisted", "autonomous"]).optional(),
  riskLevel: z.enum(["conservative", "balanced", "aggressive"]).optional(),
  maxTradeSize: z.number().positive().optional(),
  maxDailyLoss: z.number().positive().optional(),
  maxTradesPerDay: z.number().int().positive().optional(),
  minConfidence: z.number().min(0).max(1).optional(),
  allowedAssets: z.array(z.string()).optional(),
});

export const updateSettings = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => SettingsSchema.parse(d))
  .handler(async ({ data, context }) => {
    // Guard autonomous mode behind disclaimer ack
    if (data.mode === "autonomous") {
      const { data: prof } = await context.supabase.from("profiles")
        .select("autonomous_disclaimer_acked_at").eq("id", context.userId).maybeSingle();
      if (!prof?.autonomous_disclaimer_acked_at) {
        throw new Error("You must acknowledge the risk disclaimer before enabling Autonomous mode.");
      }
    }
    const patch: Record<string, unknown> = {};
    if (data.mode) patch.mode = data.mode;
    if (data.riskLevel) patch.risk_level = data.riskLevel;
    if (data.maxTradeSize !== undefined) patch.max_trade_size = data.maxTradeSize;
    if (data.maxDailyLoss !== undefined) patch.max_daily_loss = data.maxDailyLoss;
    if (data.maxTradesPerDay !== undefined) patch.max_trades_per_day = data.maxTradesPerDay;
    if (data.minConfidence !== undefined) patch.min_confidence = data.minConfidence;
    if (data.allowedAssets) patch.allowed_assets = data.allowedAssets;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { error } = await context.supabase.from("automation_settings")
      .update(patch as any).eq("user_id", context.userId);
    if (error) throw error;
    await context.supabase.from("audit_log").insert({
      user_id: context.userId, action: "settings.update", entity: "automation_settings",
      entity_id: null, payload: patch as Record<string, string | number | boolean | string[] | null>,
    });
    return { ok: true };
  });

export const acknowledgeDisclaimer = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await context.supabase.from("profiles")
      .update({ autonomous_disclaimer_acked_at: new Date().toISOString() })
      .eq("id", context.userId);
    await context.supabase.from("audit_log").insert({
      user_id: context.userId, action: "disclaimer.ack", entity: "profiles",
      entity_id: context.userId, payload: {},
    });
    return { ok: true };
  });

export const setKillSwitch = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ active: z.boolean() }).parse(d))
  .handler(async ({ data, context }) => {
    await context.supabase.from("automation_settings")
      .update({ kill_switch_active: data.active })
      .eq("user_id", context.userId);
    if (data.active) {
      // Cancel all pending signals
      await context.supabase.from("signals").update({ status: "expired", resolved_at: new Date().toISOString() })
        .eq("user_id", context.userId).eq("status", "pending");
    }
    await context.supabase.from("audit_log").insert({
      user_id: context.userId, action: data.active ? "kill_switch.activate" : "kill_switch.deactivate",
      entity: "automation_settings", entity_id: null, payload: {},
    });
    return { ok: true };
  });

// One-tap "Full Autopilot" — flips a single connection into fully autonomous
// live trading. The AI will scan markets, generate signals, run risk checks,
// and place orders on this account until the user turns it off.
// NOTE: withdrawals are NEVER enabled (security invariant) — profits stay
// in the exchange account.
export const enableFullAutopilot = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ connectionId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: conn } = await supabase.from("exchange_connections")
      .select("id,status,trading_enabled,connector_id,label,credential_ciphertext,error_history")
      .eq("id", data.connectionId).eq("user_id", userId).maybeSingle();
    if (!conn) throw new Error("Connection not found.");
    if (conn.status !== "connected") throw new Error("Connect this account first.");
    if (!conn.trading_enabled) throw new Error("Enable Trading permission on this account first.");

    if (conn.connector_id === "bybit") {
      const { decryptJSON } = await import("@/lib/crypto.server");
      const { createConnector } = await import("@/lib/connectors/factory.server");
      const creds = conn.credential_ciphertext
        ? await decryptJSON<Record<string, string>>(conn.credential_ciphertext)
        : {};
      const hasGateway = Boolean(creds.regionalGatewayUrl || creds.gatewayUrl || process.env.BYBIT_REGIONAL_GATEWAY_URL);
      if (!hasGateway) {
        try {
          const connector = createConnector(conn.connector_id, creds, { supabase, userId, connectionId: conn.id });
          await connector.getBalances();
        } catch (e) {
          const message = e instanceof Error ? e.message : String(e);
          const lower = message.toLowerCase();
          const regionBlocked = lower.includes("cloudfront")
            || lower.includes("block access from your country")
            || lower.includes("server region")
            || lower.includes("u.s ip")
            || lower.includes("us ip")
            || lower.includes("403");
          if (regionBlocked) {
            const blockedReason = "Bybit is blocking the hosted app server IP, so Full Autopilot cannot place real Bybit orders from Cloudflare yet. Configure Bybit regional routing or use another live venue.";
            const priorErrors = Array.isArray(conn.error_history) ? conn.error_history : [];
            await supabase.from("exchange_connections").update({
              health: "danger",
              last_error: blockedReason,
              error_history: [{ at: new Date().toISOString(), message: blockedReason, detail: message }, ...priorErrors].slice(0, 10),
              last_sync_at: new Date().toISOString(),
            }).eq("id", conn.id).eq("user_id", userId);
            await supabase.from("automation_settings").update({
              live_kill_until: new Date(Date.now() + 24 * 3600 * 1000).toISOString(),
              live_kill_reason: blockedReason,
            }).eq("user_id", userId);
            throw new Error(blockedReason);
          }
          throw e;
        }
      }
    }

    // Auto-ack disclaimer on autopilot enable (user is explicitly opting in).
    await supabase.from("profiles")
      .update({ autonomous_disclaimer_acked_at: new Date().toISOString() })
      .eq("id", userId);

    const { error } = await supabase.from("automation_settings").update({
      mode: "autonomous",
      autonomous_live_enabled: true,
      autonomous_default_connection_id: conn.id,
      kill_switch_active: false,
      autonomous_last_run_at: null,
      autonomous_consecutive_losses: 0,
      live_kill_reason: null,
      live_kill_until: null,
    }).eq("user_id", userId);
    if (error) throw error;

    await supabase.from("audit_log").insert({
      user_id: userId, action: "autopilot.enable", entity: "exchange_connections",
      entity_id: conn.id, payload: { connector: conn.connector_id, label: conn.label },
    });
    return { ok: true };
  });

export const disableFullAutopilot = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await context.supabase.from("automation_settings").update({
      autonomous_live_enabled: false,
      mode: "assisted",
    }).eq("user_id", context.userId);
    await context.supabase.from("audit_log").insert({
      user_id: context.userId, action: "autopilot.disable",
      entity: "automation_settings", entity_id: null, payload: {},
    });
    return { ok: true };
  });

// Quick trading-limits update. Exposed on the Accounts page so users can set
// max trades per day, size per trade, and concurrent-position ceiling without
// diving into the full Autonomous config page.
export const updateTradingLimits = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({
    max_trades_per_day: z.number().int().min(1).max(200),
    max_trade_size: z.number().min(10).max(1_000_000),
    live_max_notional_per_order: z.number().min(5).max(1_000_000),
    autonomous_max_open_positions: z.number().int().min(1).max(20),
  }).parse(d))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("automation_settings")
      .update({
        max_trades_per_day: data.max_trades_per_day,
        max_trade_size: data.max_trade_size,
        live_max_notional_per_order: data.live_max_notional_per_order,
        autonomous_max_open_positions: data.autonomous_max_open_positions,
      })
      .eq("user_id", context.userId);
    if (error) throw error;
    return { ok: true };
  });

// Unified trade history — orders + related position P&L, most recent first.
// Powers the "Trade history" card on the Dashboard.
export const getTradeHistory = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const { data: orders } = await supabase.from("orders")
      .select("id,symbol,side,qty,filled_price,status,fees,created_at,position_id,is_live,execution_venue")
      .eq("user_id", userId).order("created_at", { ascending: false }).limit(50);
    const posIds = Array.from(new Set((orders ?? []).map(o => o.position_id).filter((x): x is string => !!x)));
    let posMap = new Map<string, { status: string; realized_pnl: number | null; closed_at: string | null }>();
    if (posIds.length) {
      const { data: pos } = await supabase.from("positions")
        .select("id,status,realized_pnl,closed_at").in("id", posIds);
      posMap = new Map((pos ?? []).map(p => [p.id, {
        status: p.status, realized_pnl: p.realized_pnl as number | null, closed_at: p.closed_at as string | null,
      }]));
    }
    return (orders ?? []).map(o => ({
      ...o,
      position: o.position_id ? posMap.get(o.position_id) ?? null : null,
    }));
  });

// Generate a fresh AI signal from the market scanner. Picks the highest-
// conviction opportunity from allowed assets, stores full explainability,
// and (in Autonomous mode with a tradable direction) executes.
export const generateAndRouteSignal = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ symbol: z.string().optional() }).default({}).parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: settings } = await supabase.from("automation_settings").select("*").eq("user_id", userId).maybeSingle();
    if (!settings) throw new Error("Settings not found");
    if (settings.kill_switch_active) throw new Error("Kill switch is active. Disable it to generate signals.");

    const { analyzeSymbol, scanMarket } = await import("@/lib/trading/aiEngine.server");
    const { listTradableSymbols } = await import("@/lib/marketdata/service.server");
    // Pulls the user's real MetaTrader symbol list when connected, so
    // scanning covers forex/indices/stocks too, not just the fixed crypto set.
    const tradable = await listTradableSymbols(supabase, userId);
    const universe = (settings.allowed_assets && settings.allowed_assets.length
      ? settings.allowed_assets
      : tradable.slice(0, 12));

    const sig = data.symbol
      ? await analyzeSymbol(supabase, data.symbol, userId)
      : (await scanMarket(supabase, universe, userId))[0];
    if (!sig) throw new Error("No signal produced");
    if (sig.direction === "wait") {
      throw new Error(`No high-conviction setup on ${sig.symbol} right now (${sig.regimeLabel}). Try another symbol or wait for the market to develop.`);
    }

    const { data: inserted, error } = await supabase.from("signals").insert({
      user_id: userId,
      symbol: sig.symbol, side: sig.side,
      entry: sig.entry, stop_loss: sig.stopLoss, take_profit: sig.takeProfit,
      qty: sig.qty, confidence: sig.confidence, reasoning: sig.reasoning,
      risk_reward: sig.riskReward, status: "pending",
      expires_at: new Date(Date.now() + 4 * 60 * 60 * 1000).toISOString(),
      time_horizon: sig.timeHorizon, risk_level: sig.riskLevel,
      market_regime: sig.regime,
      indicators: sig.indicators as unknown as Record<string, never>,
      contributions: sig.contributions as unknown as Record<string, never>,
      risk_factors: sig.riskFactors as unknown as Record<string, never>,
      data_source: sig.dataSource,
      is_synthetic: sig.isSynthetic,
    }).select().single();
    if (error) throw error;

    if (sig.isSynthetic) {
      // Never let autopilot risk real money on a signal computed from
      // fabricated candles — leave it pending for manual review instead.
      await supabase.from("execution_log").insert({
        user_id: userId, event: "signal.synthetic_data_blocked", severity: "warn",
        message: `Signal for ${sig.symbol} was generated on synthetic (fake) data — no live provider was available. Auto-execution skipped.`,
        payload: { symbol: sig.symbol, dataSource: sig.dataSource },
      });
    } else if (settings.mode === "autonomous" && sig.confidence >= Number(settings.min_confidence)) {
      // Best-effort auto-execute; if the risk gate blocks it, keep the signal
      // pending so the user can still review it manually instead of failing
      // the whole generation.
      try {
        await executeSignalInternal(supabase, userId, inserted.id);
      } catch (e) {
        console.warn("[generateAndRouteSignal] auto-execute skipped:", e instanceof Error ? e.message : e);
      }
    }
    return inserted;
  });

export const scanMarketOpportunities = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { scanMarket } = await import("@/lib/trading/aiEngine.server");
    const { listSupportedSymbols } = await import("@/lib/marketdata/service.server");
    const { data: settings } = await context.supabase.from("automation_settings")
      .select("allowed_assets").eq("user_id", context.userId).maybeSingle();
    const universe = (settings?.allowed_assets && settings.allowed_assets.length
      ? settings.allowed_assets : listSupportedSymbols());
    return await scanMarket(context.supabase, universe);
  });

export const evaluateSignalOutcomes = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const { fetchLastPrice } = await import("@/lib/marketdata/service.server");
    // Evaluate signals that are >= 30 min old and unresolved on the outcome column.
    const cutoff = new Date(Date.now() - 30 * 60 * 1000).toISOString();
    const { data: pending } = await supabase.from("signals").select("*")
      .eq("user_id", userId).is("outcome_status", null)
      .neq("side", "wait").lte("created_at", cutoff).limit(50);
    let evaluated = 0;
    for (const s of pending ?? []) {
      try {
        const price = await fetchLastPrice(s.symbol, userId, supabase);
        const dir = s.side === "buy" ? 1 : -1;
        const pnlPct = ((price - Number(s.entry)) / Number(s.entry)) * dir * 100;
        let status: string;
        if (dir * (price - Number(s.take_profit)) >= 0) status = "hit_tp";
        else if (dir * (Number(s.stop_loss) - price) >= 0) status = "hit_sl";
        else status = "pending_eval";
        await supabase.from("signals").update({
          outcome_status: status, outcome_pnl_pct: pnlPct, evaluated_at: new Date().toISOString(),
        }).eq("id", s.id);
        evaluated++;
      } catch { /* ignore per-signal failures */ }
    }
    return { evaluated };
  });

export const getAiPerformance = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data } = await context.supabase.from("signals")
      .select("confidence,side,outcome_status,outcome_pnl_pct,market_regime,created_at")
      .eq("user_id", context.userId).not("outcome_status", "is", null).limit(500);
    const rows = data ?? [];
    const resolved = rows.filter(r => r.outcome_status === "hit_tp" || r.outcome_status === "hit_sl");
    const wins = resolved.filter(r => r.outcome_status === "hit_tp").length;
    // Confidence calibration buckets
    const buckets = [0.5,0.6,0.7,0.8,0.9,1.01].map((up, i, arr) => {
      const lo = i === 0 ? 0 : arr[i-1];
      const inB = resolved.filter(r => Number(r.confidence) >= lo && Number(r.confidence) < up);
      const w = inB.filter(r => r.outcome_status === "hit_tp").length;
      return { range: `${Math.round(lo*100)}-${Math.round(up*100)}%`, n: inB.length, winRate: inB.length ? w/inB.length : 0 };
    });
    return {
      total: rows.length,
      resolved: resolved.length,
      winRate: resolved.length ? wins/resolved.length : 0,
      avgPnlPct: rows.length ? rows.reduce((s,r)=>s+Number(r.outcome_pnl_pct ?? 0),0)/rows.length : 0,
      calibration: buckets,
    };
  });

async function executeSignalInternal(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  supabase: any, userId: string, signalId: string,
) {
  const { data: sig } = await supabase.from("signals").select("*")
    .eq("id", signalId).eq("user_id", userId).maybeSingle();
  if (!sig) throw new Error("Signal not found");
  if (sig.status !== "pending") throw new Error(`Signal is ${sig.status}`);

  const { evaluateRisk } = await import("@/lib/trading/riskGate.server");
  const decision = await evaluateRisk(supabase, userId, {
    symbol: sig.symbol, side: sig.side, qty: Number(sig.qty),
    entry: Number(sig.entry), stopLoss: Number(sig.stop_loss),
    takeProfit: Number(sig.take_profit), confidence: Number(sig.confidence),
  });
  if (!decision.allowed) {
    await supabase.from("signals").update({ status: "rejected", resolved_at: new Date().toISOString() })
      .eq("id", signalId);
    await supabase.from("audit_log").insert({
      user_id: userId, action: "trade.reject", entity: "signals", entity_id: signalId,
      payload: { reason: decision.reason },
    });
    throw new Error(decision.reason ?? "Rejected by risk gate");
  }

  const { data: acct } = await supabase.from("paper_accounts").select("*")
    .eq("user_id", userId).maybeSingle();
  if (!acct) throw new Error("No paper account");

  const { createPaperConnector } = await import("@/lib/connectors/paper.server");
  const conn = createPaperConnector();
  const result = await conn.placeOrder({
    symbol: sig.symbol, side: sig.side, qty: Number(sig.qty), orderType: "market",
  });
  const filledPrice = result.filledPrice ?? Number(sig.entry);
  const notional = filledPrice * Number(sig.qty);

  // Create position
  const { data: pos } = await supabase.from("positions").insert({
    user_id: userId, account_id: acct.id,
    symbol: sig.symbol,
    side: sig.side === "buy" ? "long" : "short",
    qty: sig.qty, avg_entry: filledPrice,
    stop_loss: sig.stop_loss, take_profit: sig.take_profit,
    status: "open",
    ai_reasoning: sig.reasoning, ai_confidence: sig.confidence,
  }).select().single();

  // Create order record
  await supabase.from("orders").insert({
    user_id: userId, account_id: acct.id, position_id: pos?.id,
    symbol: sig.symbol, side: sig.side, qty: sig.qty,
    order_type: "market", status: "filled",
    filled_price: filledPrice, fees: result.fees, slippage_bps: result.slippageBps,
    filled_at: new Date().toISOString(),
  });

  // Deduct cash (paper)
  await supabase.from("paper_accounts").update({
    cash_balance: Number(acct.cash_balance) - notional - result.fees,
  }).eq("id", acct.id);

  await supabase.from("signals").update({ status: "executed", resolved_at: new Date().toISOString() })
    .eq("id", signalId);

  await supabase.from("audit_log").insert({
    user_id: userId, action: "trade.execute", entity: "positions", entity_id: pos?.id,
    payload: { symbol: sig.symbol, qty: sig.qty, filledPrice, fees: result.fees },
  });
}

export const approveSignal = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ signalId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await executeSignalInternal(context.supabase, context.userId, data.signalId);
    return { ok: true };
  });

export const rejectSignal = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ signalId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await context.supabase.from("signals")
      .update({ status: "rejected", resolved_at: new Date().toISOString() })
      .eq("id", data.signalId).eq("user_id", context.userId);
    await context.supabase.from("audit_log").insert({
      user_id: context.userId, action: "signal.reject", entity: "signals",
      entity_id: data.signalId, payload: {},
    });
    return { ok: true };
  });

export const closePosition = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({
    positionId: z.string().uuid(),
    reason: z.string().default("manual"),
  }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: pos } = await supabase.from("positions").select("*")
      .eq("id", data.positionId).eq("user_id", userId).maybeSingle();
    if (!pos || pos.status !== "open") throw new Error("Position not open");
    const { createPaperConnector } = await import("@/lib/connectors/paper.server");
    const conn = createPaperConnector();
    const quote = await conn.getQuote(pos.symbol);
    const exitPrice = pos.side === "long" ? quote.bid : quote.ask;
    const dir = pos.side === "long" ? 1 : -1;
    const pnl = (exitPrice - Number(pos.avg_entry)) * dir * Number(pos.qty);
    const notional = exitPrice * Number(pos.qty);
    const fees = notional * 0.001;
    await supabase.from("positions").update({
      status: "closed", exit_price: exitPrice, exit_reason: data.reason,
      realized_pnl: pnl - fees, closed_at: new Date().toISOString(),
    }).eq("id", pos.id);
    // Return cash + realized PnL
    const { data: acct } = await supabase.from("paper_accounts").select("*")
      .eq("id", pos.account_id).maybeSingle();
    if (acct) {
      await supabase.from("paper_accounts").update({
        cash_balance: Number(acct.cash_balance) + notional - fees,
      }).eq("id", acct.id);
    }
    await supabase.from("orders").insert({
      user_id: userId, account_id: pos.account_id, position_id: pos.id,
      symbol: pos.symbol, side: pos.side === "long" ? "sell" : "buy", qty: pos.qty,
      order_type: "market", status: "filled", filled_price: exitPrice,
      fees, slippage_bps: 5, filled_at: new Date().toISOString(),
    });
    await supabase.from("audit_log").insert({
      user_id: userId, action: "position.close", entity: "positions",
      entity_id: pos.id, payload: { reason: data.reason, exitPrice, pnl },
    });
    return { ok: true };
  });

export const getAuditLog = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data } = await context.supabase.from("audit_log").select("*")
      .eq("user_id", context.userId).order("created_at", { ascending: false }).limit(100);
    return data ?? [];
  });

// ---------- Universal Broker Hub: health & permission scanning ----------
// Runs the connector's checkHealth/getApiPermissions if the connector
// exposes them, records latency + a redacted permission snapshot, and
// appends any error to the connection's error_history. This is the single
// endpoint the Connection Health Dashboard polls — every broker,
// regardless of auth method, is scanned through the same code path.
export const scanConnectionHealth = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: conn, error } = await context.supabase
      .from("exchange_connections").select("*")
      .eq("id", data.id).eq("user_id", context.userId).maybeSingle();
    if (error || !conn) throw new Error("Connection not found");

    const { decryptJSON } = await import("@/lib/crypto.server");
    const { createConnector } = await import("@/lib/connectors/factory.server");
    const creds = conn.credential_ciphertext
      ? await decryptJSON<Record<string, string>>(conn.credential_ciphertext) : {};
    const connector = createConnector(conn.connector_id, creds, {
      supabase: context.supabase, userId: context.userId, connectionId: conn.id,
    });

    const t0 = Date.now();
    let ok = true;
    let message = "";
    let permissions: Record<string, boolean> = {};
    try {
      if (connector.checkHealth) {
        const h = await connector.checkHealth();
        ok = h.ok; message = h.message ?? "";
      } else {
        const v = await connector.verify();
        ok = v.ok; message = v.message ?? "";
      }
      if (connector.getApiPermissions) {
        const p = await connector.getApiPermissions();
        permissions = {
          reading: p.enableReading,
          trading: p.enableSpotAndMarginTrading,
          withdrawals: p.enableWithdrawals,
          futures: p.enableFutures ?? false,
          ipRestricted: p.ipRestrict ?? false,
        };
        // Hard revocation if withdrawal permission is discovered live.
        if (p.enableWithdrawals) {
          await context.supabase.from("exchange_connections").update({
            status: "disconnected", trading_enabled: false, health: "danger",
          }).eq("id", conn.id);
          await context.supabase.from("audit_log").insert({
            user_id: context.userId, action: "connection.withdraw_scope_detected",
            entity: "exchange_connections", entity_id: conn.id,
            payload: { message: "Auto-revoked: withdrawal permission detected." },
          });
          throw new Error("This API key has WITHDRAWAL permission enabled. Connection was auto-revoked. Regenerate the key without withdrawal rights.");
        }
      }
    } catch (e) {
      ok = false;
      message = e instanceof Error ? e.message : String(e);
    }
    const latency = Date.now() - t0;

    const priorErrors = Array.isArray(conn.error_history) ? conn.error_history : [];
    const nextErrors = ok
      ? priorErrors
      : [{ at: new Date().toISOString(), message }, ...priorErrors].slice(0, 10);
    const lowerMessage = message.toLowerCase();
    const regionBlocked = lowerMessage.includes("cloudfront")
      || lowerMessage.includes("block access from your country")
      || lowerMessage.includes("server region")
      || lowerMessage.includes("u.s ip")
      || lowerMessage.includes("us ip")
      || lowerMessage.includes("403");

    await context.supabase.from("exchange_connections").update({
      latency_ms: latency,
      permissions_snapshot: { ...(conn.permissions_snapshot as Record<string, unknown> ?? {}), live: permissions } as never,
      error_history: nextErrors,
      last_error: ok ? null : message,
      health: ok ? "healthy" : regionBlocked ? "danger" : "warning",
      last_sync_at: new Date().toISOString(),
    }).eq("id", conn.id);

    return { ok, latencyMs: latency, permissions, message };
  });

// Runs the full connector test suite for a single connection and stores the
// resulting report. Read-only against the venue — never places live orders.
export const runConnectorTests = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { runConnectorTestSuite } = await import("@/lib/connectors/testSuite.server");
    return await runConnectorTestSuite(context.supabase, context.userId, data.id);
  });

// Client-safe accessor for the capability registry — used by wizard + badges.
export const listConnectorCapabilities = createServerFn({ method: "GET" })
  .handler(async () => {
    const { allCapabilities } = await import("@/lib/connectors/capabilities");
    return allCapabilities();
  });

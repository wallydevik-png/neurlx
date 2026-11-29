import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";

/* eslint-disable @typescript-eslint/no-explicit-any */
async function requireAdmin(supabase: SupabaseClient<any, any, any>, userId: string): Promise<boolean> {
  const { data } = await supabase.rpc("has_role", { _user_id: userId, _role: "admin" });
  return Boolean(data);
}

export const getMemecoinOutcomeAdmin = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    if (!await requireAdmin(context.supabase, context.userId)) {
      return { isAdmin: false as const, scoreBuckets: [], riskFlags: [], suggestions: [], versions: [], activeVersion: null };
    }
    const [{ data: rows }, { data: versions }] = await Promise.all([
      context.supabase.from("memecoin_signal_outcomes").select("*").order("created_at", { ascending: false }).limit(5000),
      context.supabase.from("memecoin_scoring_config").select("*").order("version", { ascending: false }).limit(30),
    ]);
    const { buildOutcomeAnalytics, suggestScoringAdjustments } = await import("./memecoin/outcomeAnalytics");
    const samples = (rows ?? []).map(row => ({
      score: Number(row.score),
      riskFlags: Array.isArray(row.risk_flags) ? row.risk_flags as string[] : [],
      entryReferencePrice: Number(row.entry_reference_price),
      price5m: row.price_5m == null ? null : Number(row.price_5m),
      price15m: row.price_15m == null ? null : Number(row.price_15m),
      price60m: row.price_60m == null ? null : Number(row.price_60m),
    }));
    const analytics = buildOutcomeAnalytics(samples);
    return {
      isAdmin: true as const,
      ...analytics,
      suggestions: suggestScoringAdjustments(analytics.scoreBuckets),
      versions: versions ?? [],
      activeVersion: (versions ?? []).find(version => version.status === "active") ?? null,
    };
  });

export const approveMemecoinScoringSuggestion = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({
    key: z.string().min(1).max(80),
    direction: z.enum(["tighten", "review"]),
  }).parse(input))
  .handler(async ({ data, context }) => {
    if (!await requireAdmin(context.supabase, context.userId)) throw new Error("Only an admin can approve scoring changes");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const [{ data: outcomes }, { data: active }] = await Promise.all([
      supabaseAdmin.from("memecoin_signal_outcomes").select("*").limit(5000),
      supabaseAdmin.from("memecoin_scoring_config").select("config").eq("status", "active").maybeSingle(),
    ]);
    const { buildOutcomeAnalytics, suggestScoringAdjustments } = await import("./memecoin/outcomeAnalytics");
    const { configFromSuggestion, sanitizeScoringConfig } = await import("./memecoin/scoringConfig");
    const samples = (outcomes ?? []).map(row => ({
      score: Number(row.score), riskFlags: Array.isArray(row.risk_flags) ? row.risk_flags as string[] : [],
      entryReferencePrice: Number(row.entry_reference_price),
      price5m: row.price_5m == null ? null : Number(row.price_5m),
      price15m: row.price_15m == null ? null : Number(row.price_15m),
      price60m: row.price_60m == null ? null : Number(row.price_60m),
    }));
    const suggestion = suggestScoringAdjustments(buildOutcomeAnalytics(samples).scoreBuckets)
      .find(item => item.key === data.key && item.direction === data.direction);
    if (!suggestion) throw new Error("That suggestion is unavailable or no longer has enough resolved samples");
    const config = configFromSuggestion(sanitizeScoringConfig(active?.config), data.direction);
    const { data: versionId, error } = await supabaseAdmin.rpc("create_memecoin_scoring_version", {
      _config: config,
      _approved_by: context.userId,
      _suggestion_key: suggestion.key,
      _sample_size: suggestion.sampleSize,
    });
    if (error) throw new Error(error.message);
    await supabaseAdmin.from("audit_log").insert({
      user_id: context.userId, action: "memecoin.scoring_suggestion_approved",
      entity: "memecoin_scoring_config", entity_id: String(versionId),
      payload: { key: suggestion.key, direction: data.direction, sampleSize: suggestion.sampleSize },
    });
    return { ok: true, versionId };
  });

export const rollbackMemecoinScoringConfig = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ version: z.number().int().positive() }).parse(input))
  .handler(async ({ data, context }) => {
    if (!await requireAdmin(context.supabase, context.userId)) throw new Error("Only an admin can roll back scoring changes");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: target, error: targetError } = await supabaseAdmin.from("memecoin_scoring_config")
      .select("version,config").eq("version", data.version).maybeSingle();
    if (targetError || !target) throw new Error("Scoring version not found");
    const { sanitizeScoringConfig } = await import("./memecoin/scoringConfig");
    const { data: versionId, error } = await supabaseAdmin.rpc("create_memecoin_scoring_version", {
      _config: sanitizeScoringConfig(target.config),
      _approved_by: context.userId,
      _suggestion_key: "rollback",
      _sample_size: null,
      _rollback_from_version: data.version,
    });
    if (error) throw new Error(error.message);
    await supabaseAdmin.from("audit_log").insert({
      user_id: context.userId, action: "memecoin.scoring_rollback",
      entity: "memecoin_scoring_config", entity_id: String(versionId), payload: { fromVersion: data.version },
    });
    return { ok: true, versionId };
  });

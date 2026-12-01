import type { SupabaseClient } from "@supabase/supabase-js";
import { generateResponse } from "@lovable.dev/ai-gateway";
import { applyDebateDecision, canRunDebate, parseDebateAnalysis, type AppliedDebateDecision, type DebateAnalysis, type DebateRole } from "./debateDecision";

/* eslint-disable @typescript-eslint/no-explicit-any */
type DB = SupabaseClient<any, any, any>;

const ROLES: DebateRole[] = ["bull", "bear", "risk_manager"];
const PASS = (size: number): AppliedDebateDecision => ({
  approved: size > 0, size, verdict: "approve", sizeMultiplier: 1,
});

export interface TradeDebateInput {
  userId: string;
  signalId: string;
  symbol: string;
  committeeSize: number;
  enabled: boolean;
  dailyCallCap: number;
  context: Record<string, unknown>;
}

export interface TradeDebateResult {
  id: string | null;
  status: "disabled" | "skipped" | "completed";
  decision: AppliedDebateDecision;
  callCount: number;
  skipReason?: string;
}

function responseText(response: unknown): string {
  const output = (response as { output?: Array<{ type?: string; content?: Array<{ type?: string; text?: string }> }> }).output ?? [];
  return output.flatMap((item) => item.type === "message" ? item.content ?? [] : [])
    .filter((content) => content.type === "output_text" && typeof content.text === "string")
    .map((content) => content.text).join("").trim();
}

async function requestAnalysis(input: TradeDebateInput, role: DebateRole): Promise<DebateAnalysis> {
  const roleInstruction = role === "bull"
    ? "Assess only whether the already-approved thesis remains valid. You cannot advocate a larger trade."
    : role === "bear"
      ? "Challenge the setup using contrary indicators, momentum, and market intelligence."
      : "Prioritize capital preservation, higher-timeframe conflicts, exposure, and tail risk. Veto when evidence is inadequate.";
  const response = await generateResponse({
    model: "openai/gpt-6-astra",
    instructions: `You are the ${role} in a post-approval trade review. ${roleInstruction} Return only the requested structured verdict. 'approve' preserves size, 'reduce' reduces it, and 'veto' blocks it. Never originate a trade or increase committee size.`,
    input: [{ role: "user", content: `Review this committee-approved trade. Return JSON.\n${JSON.stringify({ symbol: input.symbol, committeeSize: input.committeeSize, ...input.context })}` }],
    text: {
      format: {
        type: "json_schema",
        name: "trade_review",
        strict: true,
        schema: {
          type: "object",
          properties: {
            verdict: { type: "string", enum: ["approve", "reduce", "veto"] },
            sizeMultiplier: { type: "number", minimum: 0, maximum: 1 },
            reason: { type: "string", minLength: 1, maxLength: 600 },
          },
          required: ["verdict", "sizeMultiplier", "reason"],
          additionalProperties: false,
        },
      },
    },
    max_output_tokens: 350,
    reasoning: { effort: "low" },
  }, { signal: AbortSignal.timeout(8_000), maxRetries: 0, runId: `${input.userId}:${input.signalId}:${role}` });
  const text = responseText(response);
  if (!text) throw new Error("empty structured response");
  return parseDebateAnalysis(role, text);
}

async function persistDebate(db: DB, input: TradeDebateInput, result: TradeDebateResult, analyses: DebateAnalysis[]): Promise<string | null> {
  const { data, error } = await db.from("trade_debates").insert({
    user_id: input.userId,
    signal_id: input.signalId,
    symbol: input.symbol,
    committee_size: input.committeeSize,
    final_size: result.decision.size,
    verdict: result.decision.verdict,
    status: result.status,
    skip_reason: result.skipReason ?? null,
    call_count: result.callCount,
    transcripts: { context: input.context, analyses },
  }).select("id").maybeSingle();
  if (error) {
    console.error(`[trade-debate] audit insert failed: ${error.message}`);
    return null;
  }
  return (data?.id as string | undefined) ?? null;
}

export async function runTradeDebate(db: DB, input: TradeDebateInput): Promise<TradeDebateResult> {
  if (!input.enabled) return { id: null, status: "disabled", decision: PASS(input.committeeSize), callCount: 0 };
  // Audit rows are service-writable only. The engine reaches this module after
  // authenticating/scoping the user; the browser never receives write grants.
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const auditDb = supabaseAdmin as DB;
  const dayStart = new Date();
  dayStart.setUTCHours(0, 0, 0, 0);
  const { data: prior, error: priorError } = await auditDb.from("trade_debates").select("call_count")
    .eq("user_id", input.userId).gte("created_at", dayStart.toISOString());
  if (priorError) {
    const result: TradeDebateResult = {
      id: null, status: "skipped", decision: PASS(input.committeeSize), callCount: 0,
      skipReason: "daily_llm_call_cap_unavailable",
    };
    result.id = await persistDebate(auditDb, input, result, []);
    return result;
  }
  const used = (prior ?? []).reduce((sum: number, row: { call_count: number }) => sum + Number(row.call_count ?? 0), 0);
  if (!canRunDebate(used, input.dailyCallCap, ROLES.length)) {
    const result: TradeDebateResult = {
      id: null, status: "skipped", decision: PASS(input.committeeSize), callCount: 0,
      skipReason: `daily_llm_call_cap:${used}/${input.dailyCallCap}`,
    };
    result.id = await persistDebate(auditDb, input, result, []);
    return result;
  }

  const settled = await Promise.allSettled(ROLES.map((role) => requestAnalysis(input, role)));
  const analyses = settled.flatMap((result) => result.status === "fulfilled" ? [result.value] : []);
  if (analyses.length !== ROLES.length) {
    const reasons = settled.flatMap((result, index) => result.status === "rejected"
      ? [`${ROLES[index]}:${result.reason instanceof Error ? result.reason.message : "failed"}`] : []);
    const result: TradeDebateResult = {
      id: null, status: "skipped", decision: PASS(input.committeeSize), callCount: ROLES.length,
      skipReason: `debate_incomplete:${reasons.join("|").slice(0, 500)}`,
    };
    result.id = await persistDebate(auditDb, input, result, analyses);
    return result;
  }

  const result: TradeDebateResult = {
    id: null, status: "completed", decision: applyDebateDecision(input.committeeSize, analyses), callCount: ROLES.length,
  };
  result.id = await persistDebate(auditDb, input, result, analyses);
  return result;
}

export async function linkTradeDebate(db: DB, debateId: string | null, orderId: string, positionId: string | null): Promise<void> {
  if (!debateId) return;
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  await supabaseAdmin.from("trade_debates").update({ order_id: orderId, position_id: positionId }).eq("id", debateId);
}

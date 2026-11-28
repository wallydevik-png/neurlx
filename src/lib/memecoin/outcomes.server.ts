import type { SupabaseClient } from "@supabase/supabase-js";
import { priceForMint } from "./scanner.server";
import { returnAtHorizon, type OutcomeHorizon } from "./outcomeAnalytics";

/* eslint-disable @typescript-eslint/no-explicit-any */
type DB = SupabaseClient<any, any, any>;

export interface PersistedSignalForOutcome {
  id: string;
  mint: string;
  score: number;
  verdict: string;
  price_usd: number | string | null;
  risk_flags?: unknown;
}

export function stableRiskFlags(flags: unknown): string[] {
  if (!Array.isArray(flags)) return [];
  const categories = new Set<string>();
  for (const flag of flags) {
    const text = String(flag).toLowerCase();
    if (text.includes("thin liquidity")) categories.add("thin_liquidity");
    else if (text.includes("turnover")) categories.add("turnover");
    else if (text.includes("distribution") || text.includes("sellers")) categories.add("sell_pressure");
    else if (text.includes("under 15 minutes")) categories.add("launch_window");
    else if (text.includes("vertical")) categories.add("vertical_momentum");
    else if (text.includes("breaking down")) categories.add("breakdown");
    else if (text.includes("liquidity is tiny")) categories.add("low_liquidity_fdv");
    else if (text.includes("trades in 24h")) categories.add("low_transactions");
    else if (text.includes("socials")) categories.add("no_socials");
    else if (text.includes("no trading activity")) categories.add("inactive");
    else categories.add(text.replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "").slice(0, 60));
  }
  return [...categories].filter(Boolean);
}

export async function recordSignalOutcomes(db: DB, signals: PersistedSignalForOutcome[]): Promise<void> {
  const rows = signals
    .filter((signal) => (signal.verdict === "snipe" || signal.verdict === "watch") && Number(signal.price_usd) > 0)
    .map((signal) => ({
      signal_id: signal.id,
      mint: signal.mint,
      score: signal.score,
      verdict: signal.verdict,
      risk_flags: stableRiskFlags(signal.risk_flags),
      entry_reference_price: Number(signal.price_usd),
    }));
  if (!rows.length) return;
  const { error } = await db.from("memecoin_signal_outcomes")
    .upsert(rows, { onConflict: "signal_id", ignoreDuplicates: true });
  if (error) throw new Error(`Forward-test outcome insert failed: ${error.message}`);
}

const HORIZONS: Array<{ key: OutcomeHorizon; minutes: number; graceMinutes: number; priceColumn: string; returnColumn: string }> = [
  { key: "5m", minutes: 5, graceMinutes: 2, priceColumn: "price_5m", returnColumn: "return_5m" },
  { key: "15m", minutes: 15, graceMinutes: 3, priceColumn: "price_15m", returnColumn: "return_15m" },
  { key: "60m", minutes: 60, graceMinutes: 10, priceColumn: "price_60m", returnColumn: "return_60m" },
];

export async function resolveMemecoinSignalOutcomes(db: DB, deadlineMs: number, batchSize = 20) {
  const summary = { processed: 0, resolved: 0, unresolved: 0, deferred: 0, errors: [] as string[] };
  const { data: rows, error } = await db.from("memecoin_signal_outcomes")
    .select("*").eq("status", "pending").order("created_at", { ascending: true }).limit(Math.max(1, Math.min(100, batchSize)));
  if (error) return { ...summary, errors: [error.message] };

  for (const row of rows ?? []) {
    if (Date.now() >= deadlineMs) {
      summary.deferred += 1;
      continue;
    }
    const ageMinutes = (Date.now() - Date.parse(row.created_at)) / 60_000;
    const due = HORIZONS.filter((horizon) => ageMinutes >= horizon.minutes);
    if (!due.length) continue;
    const patch: Record<string, number | string | null> = {};
    const needsPrice = due.some((horizon) => row[horizon.priceColumn] == null && ageMinutes <= horizon.minutes + horizon.graceMinutes);
    let price: number | null = null;
    if (needsPrice) {
      try {
        price = await priceForMint(row.mint);
      } catch (error) {
        summary.errors.push(`${row.mint}: ${error instanceof Error ? error.message : "price unavailable"}`);
      }
    }
    for (const horizon of due) {
      if (row[horizon.priceColumn] != null || ageMinutes > horizon.minutes + horizon.graceMinutes || !(price && price > 0)) continue;
      patch[horizon.priceColumn] = price;
      patch[horizon.returnColumn] = returnAtHorizon({
        score: row.score,
        entryReferencePrice: Number(row.entry_reference_price),
        [horizon.priceColumn === "price_5m" ? "price5m" : horizon.priceColumn === "price_15m" ? "price15m" : "price60m"]: price,
      }, horizon.key);
    }
    const last = HORIZONS[2]!;
    if (ageMinutes >= last.minutes + last.graceMinutes) {
      const terminalPrice = patch[last.priceColumn] ?? row[last.priceColumn];
      patch.status = terminalPrice != null ? "resolved" : "unresolved";
      patch.resolved_at = new Date().toISOString();
    }
    if (Object.keys(patch).length) {
      const { error: updateError } = await db.from("memecoin_signal_outcomes").update(patch).eq("id", row.id).eq("status", "pending");
      if (updateError) summary.errors.push(`${row.mint}: ${updateError.message}`);
    }
    summary.processed += 1;
    if (patch.status === "resolved") summary.resolved += 1;
    if (patch.status === "unresolved") summary.unresolved += 1;
  }
  return summary;
}

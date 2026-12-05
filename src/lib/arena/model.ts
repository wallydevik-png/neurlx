import { EXIT_DEFAULTS, type ExitParams } from '../memecoin/exitRules';
export const ARENA_DEFAULTS = { arena_enabled: true, starting_balance_usd: 1_000_000,
  max_bots: 8, assessment_interval_hours: 6, evolution_min_hours: 24 };
export const PARAM_RANGES: Record<string, [number, number]> = {
  min_score: [70, 100], take_profit_pct: [10, 200], stop_loss_pct: [1, 25], trailing_stop_pct: [1, 20],
  time_stop_minutes: [5, 1440], time_stop_flat_pct: [0, 10], breakeven_trigger_pct: [5, 30],
  breakeven_buffer_pct: [0, 5], max_open_positions: [1, 12], position_pct_of_equity: [0.1, 5],
  max_position_pct_of_liquidity: [0.01, 1], reentry_cooldown_minutes: [180, 10080],
  stop_loss_reentry_cooldown_minutes: [720, 10080], sol_gate_pct: [-4, 0],
};
export type BotParams = ExitParams & { min_score: number; max_open_positions: number;
  position_pct_of_equity: number; max_position_pct_of_liquidity: number; control_buy_amount_sol?: number };
export const BOT_DEFAULTS: BotParams = { ...EXIT_DEFAULTS, enhanced_rules_enabled: true,
  min_score: 70, take_profit_pct: 60, stop_loss_pct: 25, trailing_stop_pct: 20,
  max_open_positions: 3, position_pct_of_equity: 5, max_position_pct_of_liquidity: 1 };
export function clampParams(input: Partial<BotParams>): BotParams {
  const result = { ...BOT_DEFAULTS, ...input };
  for (const [key, [min, max]] of Object.entries(PARAM_RANGES)) {
    const raw = Number((result as unknown as Record<string, unknown>)[key]);
    (result as unknown as Record<string, unknown>)[key] = Math.min(max, Math.max(min, Number.isFinite(raw) ? raw : min));
  }
  result.max_open_positions = Math.floor(result.max_open_positions);
  return result;
}
export interface Bot { id: string; user_id: string; name: string; params: BotParams;
  role: 'control' | 'seed' | 'evolved'; generation: number; parent_ids: string[];
  status: 'active' | 'retired'; created_at: string; retired_at: string | null }
export interface Account { bot_id: string; starting_balance_usd: number; cash_usd: number;
  equity_usd: number; peak_equity_usd: number; updated_at: string }
export interface PaperPosition { id: string; bot_id: string; user_id: string; mint: string; symbol: string;
  status: 'pending' | 'open' | 'closed' | 'cancelled'; amount_usd: number; tokens: number;
  entry_price_usd: number; peak_price_usd: number; stop_price_usd: number; liquidity_usd: number;
  fee_usd: number; slippage_usd: number; price_impact_pct: number; entry_tag: string;
  exit_reason: string | null; exit_pending_at: string | null; created_at: string; opened_at: string | null; closed_at: string | null }
export interface PaperTrade { id: string; position_id: string; user_id: string; bot_id: string;
  mint: string; symbol: string; amount_usd: number; proceeds_usd: number; pnl_usd: number;
  fee_usd: number; slippage_usd: number; price_impact_pct: number; entry_tag: string;
  exit_reason: string; opened_at: string; closed_at: string }
export interface Observation { mint: string; symbol: string; price: number; liquidity: number;
  score: number; verdict: string; buySellRatio: number; fdv: number; reasons: string[]; rugPassed: boolean;
  rugMetrics?: { top1HolderPct?: number; top10HolderPct?: number; roundTripLossPct?: number } }
export function entrySafe(c: Observation) {
  return c.rugPassed && c.verdict === 'snipe' && c.price > 0 && c.liquidity >= 15000
    && c.buySellRatio >= 0.6 && (c.fdv <= 0 || c.liquidity / c.fdv >= 0.008);
}
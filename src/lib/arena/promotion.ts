import { clampParams, type BotParams } from './model';
export const LIVE_PARAM_KEYS=['min_score','take_profit_pct','stop_loss_pct','trailing_stop_pct','max_open_positions',
  'time_stop_minutes','time_stop_flat_pct','breakeven_trigger_pct','breakeven_buffer_pct','reentry_cooldown_minutes',
  'stop_loss_reentry_cooldown_minutes','sol_gate_pct'] as const;
export function promotionPatch(params:BotParams,live:Record<string,unknown>) {
  const safe=clampParams(params);const patch:Record<string,number|boolean>={};
  for(const key of LIVE_PARAM_KEYS)patch[key]=Number(safe[key]);
  // Promotion can only tighten live risk limits, never increase risk or relax an entry gate.
  for(const key of ['min_score','reentry_cooldown_minutes','stop_loss_reentry_cooldown_minutes','sol_gate_pct','breakeven_buffer_pct'] as const)
    patch[key]=Math.max(Number(patch[key]),Number(live[key]??patch[key]));
  for(const key of ['stop_loss_pct','trailing_stop_pct','max_open_positions','breakeven_trigger_pct','time_stop_flat_pct','time_stop_minutes','take_profit_pct'] as const)
    patch[key]=Math.min(Number(patch[key]),Number(live[key]??patch[key]));
  patch['enhanced_rules_enabled']=true;
  return patch;
}

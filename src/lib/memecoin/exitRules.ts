export const EXIT_DEFAULTS = {
  enhanced_rules_enabled: false, time_stop_minutes: 90, time_stop_flat_pct: 10,
  breakeven_trigger_pct: 30, breakeven_buffer_pct: 2,
  reentry_cooldown_minutes: 180, stop_loss_reentry_cooldown_minutes: 720,
  sol_gate_pct: -4,
};
export type ExitParams = typeof EXIT_DEFAULTS & {
  take_profit_pct: number; stop_loss_pct: number; trailing_stop_pct: number;
};
export type ExitPosition = { entry: number; peak: number; openedAt: number; stop?: number };
export function decideExit(position: ExitPosition, price: number, now: number, params: ExitParams) {
  const peak = Math.max(position.peak, price, position.entry);
  const initialStop = position.entry * (1 - params.stop_loss_pct / 100);
  let stop = Math.max(position.stop ?? initialStop, initialStop);
  if (!(position.entry > 0 && price > 0)) return { reason: null, peak, stop };
  const gain = (price / position.entry - 1) * 100;
  const peakGain = (peak / position.entry - 1) * 100;
  if (params.enhanced_rules_enabled && peakGain + 1e-8 >= params.breakeven_trigger_pct) {
    stop = Math.max(stop, position.entry * (1 + params.breakeven_buffer_pct / 100));
  }
  let reason: string | null = null;
  if (gain + 1e-8 >= params.take_profit_pct) reason = 'take_profit';
  else if (price <= stop + 1e-10) reason = stop > initialStop ? 'breakeven' : 'stop_loss';
  else if (gain > 15 && (price / peak - 1) * 100 <= -params.trailing_stop_pct) reason = 'trailing_stop';
  else if (params.enhanced_rules_enabled && now - position.openedAt > params.time_stop_minutes * 60_000
    && Math.abs(gain) <= params.time_stop_flat_pct + 1e-8) reason = 'time_stop';
  return { reason, peak, stop };
}
export function reentryAllowed(closedAt: number, reason: string, now: number, params: typeof EXIT_DEFAULTS) {
  if (!params.enhanced_rules_enabled) return true;
  const minutes = reason.startsWith('stop_loss') ? params.stop_loss_reentry_cooldown_minutes : params.reentry_cooldown_minutes;
  return now >= closedAt + minutes * 60_000;
}
export function solEntryAllowed(change1h: number | null, params: typeof EXIT_DEFAULTS) {
  return !params.enhanced_rules_enabled || change1h === null || change1h >= params.sol_gate_pct;
}
import { z } from 'zod';

export const PAPER_DAILY_LOSS_PCT = 2;
export const paperDailyLossSchema = z.number().finite().min(0.1).max(10);

// Daily realized P&L is measured over the engine's rolling 24-hour window.
export function paperDailyLossBlocked(equity: number, dailyPnl: number, percent: number = PAPER_DAILY_LOSS_PCT) {
  if (!Number.isFinite(equity) || equity <= 0 || !Number.isFinite(dailyPnl) || !paperDailyLossSchema.safeParse(percent).success) return true;
  return dailyPnl <= -(equity * percent / 100);
}
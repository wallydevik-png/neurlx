export function modeledFill(side: 'buy' | 'sell', size: number, price: number, liquidity: number, solUsd: number) {
  if (![size, price, liquidity, solUsd].every(v => Number.isFinite(v) && v > 0)) return null;
  const impact = size / (liquidity / 2 + size);
  if (impact > 0.03) return null;
  const fillPrice = price * (side === 'buy' ? 1 + impact : 1 - impact);
  // Base + priority fee, charged on both legs. Do not pretend fees are zero if SOL is unavailable.
  const fee = 0.000105 * solUsd;
  return { fillPrice, fee, impactPct: impact * 100, slippage: size * impact };
}
export function positionBudget(equity: number, cash: number, liquidity: number, equityPct: number, liquidityPct: number) {
  return Math.max(0, Math.min(cash, equity * equityPct / 100, liquidity * liquidityPct / 100));
}
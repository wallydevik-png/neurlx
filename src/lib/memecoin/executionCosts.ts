export function computeBuyFundingNeed(
  buyAmountSol: number,
  submissionMode: "standard" | "private",
  privateMaxTipLamports = 0,
  baseFeeReserveSol = 0.01,
): number {
  if (!Number.isFinite(buyAmountSol) || buyAmountSol < 0) throw new Error("Buy amount must be nonnegative");
  if (!Number.isFinite(baseFeeReserveSol) || baseFeeReserveSol < 0) throw new Error("Fee reserve must be nonnegative");
  if (!Number.isFinite(privateMaxTipLamports) || privateMaxTipLamports < 0) throw new Error("Private tip cap must be nonnegative");
  const tipSol = submissionMode === "private" ? privateMaxTipLamports / 1e9 : 0;
  return buyAmountSol + baseFeeReserveSol + tipSol;
}

import { describe, it, expect } from 'vitest';
import { PAPER_DAILY_LOSS_PCT, paperDailyLossBlocked, paperDailyLossSchema } from './risk';

describe('isolated paper daily loss cap', () => {
  it('defaults to 2% and allows a $259 loss on $1M paper equity', () => {
    expect(PAPER_DAILY_LOSS_PCT).toBe(2);
    expect(paperDailyLossBlocked(1000000, -259)).toBe(false);
  });
  it('blocks at the 2% boundary, not before it', () => {
    expect(paperDailyLossBlocked(1000000, -19999)).toBe(false);
    expect(paperDailyLossBlocked(1000000, -20000)).toBe(true);
  });
  it('scales the cap to each bot equity', () => {
    expect(paperDailyLossBlocked(10000, -200)).toBe(true);
    expect(paperDailyLossBlocked(1000000, -200)).toBe(false);
  });
  it('honors an owner-selected paper percentage', () => {
    expect(paperDailyLossBlocked(1000000, -30000, 2)).toBe(true);
    expect(paperDailyLossBlocked(1000000, -30000, 5)).toBe(false);
  });
  it('does not allow disabling the cap or exceeding 10%', () => {
    for (const value of [0, -1, 0.09, 10.01, Infinity, NaN]) expect(paperDailyLossSchema.safeParse(value).success).toBe(false);
    expect(paperDailyLossSchema.parse(0.1)).toBe(0.1);
    expect(paperDailyLossSchema.parse(10)).toBe(10);
  });
  it('fails closed on invalid accounting or settings', () => {
    expect(paperDailyLossBlocked(0, -1)).toBe(true);
    expect(paperDailyLossBlocked(NaN, -1)).toBe(true);
    expect(paperDailyLossBlocked(1000000, NaN)).toBe(true);
    expect(paperDailyLossBlocked(1000000, -1, 0)).toBe(true);
  });
});
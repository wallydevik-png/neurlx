import type { Bot, PaperTrade } from './model';
export interface Metrics { count: number; netPnl: number; winRate: number; expectancy: number;
  expectancyPct: number; profitFactor: number | null; maxDrawdownPct: number; averageHoldMinutes: number;
  timeInMarketPct: number; bestTrade: number | null; worstTrade: number | null; score: number; provisional: boolean }
export function measure(trades: PaperTrade[], curve: { equity_usd: number; created_at: string }[], start: number, end: number,
  openIntervals: { openedAt: number; closedAt: number }[] = []): Metrics {
  const ordered = [...trades].sort((a,b) => Date.parse(a.closed_at) - Date.parse(b.closed_at));
  const pnl = ordered.map(t => Number(t.pnl_usd));
  const netPnl = pnl.reduce((a,b) => a+b,0);
  const wins = pnl.filter(v => v > 0); const losses = pnl.filter(v => v < 0);
  const grossLoss = -losses.reduce((a,b) => a+b,0);
  let peak = 0, dd = 0;
  for (const point of [...curve].sort((a,b) => Date.parse(a.created_at)-Date.parse(b.created_at))) {
    peak = Math.max(peak,Number(point.equity_usd));
    if (peak > 0) dd = Math.max(dd,100*(peak-Number(point.equity_usd))/peak);
  }
  const intervals = [...ordered.map(t => ({ openedAt: Date.parse(t.opened_at), closedAt: Date.parse(t.closed_at) })), ...openIntervals]
    .map(t => [Math.max(start,t.openedAt),Math.min(end,t.closedAt)])
    .filter(([a,b]) => b > a).sort((a,b) => a[0]-b[0]);
  let occupied=0, until=start;
  for (const [a,b] of intervals) { occupied += Math.max(0,b-Math.max(a,until)); until=Math.max(until,b); }
  const expectancyPct = ordered.length ? ordered.reduce((a,t) => a + (t.amount_usd > 0 ? 100*t.pnl_usd/t.amount_usd : 0),0)/ordered.length : 0;
  return { count:pnl.length,netPnl,winRate:pnl.length ? 100*wins.length/pnl.length:0,
    expectancy:pnl.length?netPnl/pnl.length:0,expectancyPct,
    profitFactor:grossLoss>0?wins.reduce((a,b)=>a+b,0)/grossLoss:null,
    maxDrawdownPct:dd,averageHoldMinutes:ordered.length?ordered.reduce((a,t)=>a+(Date.parse(t.closed_at)-Date.parse(t.opened_at))/60000,0)/ordered.length:0,
    timeInMarketPct:end>start?100*occupied/(end-start):0,bestTrade:pnl.length?Math.max(...pnl):null,worstTrade:pnl.length?Math.min(...pnl):null,
    score:expectancyPct/Math.max(0.01,dd)*Math.min(1,pnl.length/100),provisional:pnl.length<30 };
}
export function rankBots(bots: Bot[], metrics: Record<string,Metrics>) {
  return bots.filter(b => !metrics[b.id]?.provisional && metrics[b.id])
    .sort((a,b) => metrics[b.id].score-metrics[a.id].score || a.id.localeCompare(b.id)).map(b=>b.id);
}
export function compareBots(bots: Bot[], ranking: string[], trades: PaperTrade[]) {
  if (ranking.length<2) return 'Not enough ranked bots yet. Each bot needs 30 closed trades in the assessment window.';
  const n=Math.max(1,Math.ceil(ranking.length/4));
  const top=bots.filter(b=>ranking.slice(0,n).includes(b.id));
  const bottom=bots.filter(b=>ranking.slice(-n).includes(b.id));
  const average=(group:Bot[],key:string)=>group.reduce((s,b)=>s+Number((b.params as unknown as Record<string,unknown>)[key]),0)/group.length;
  const parameters=['min_score','stop_loss_pct','take_profit_pct','time_stop_minutes','position_pct_of_equity']
    .map(k=>`${k.replaceAll('_',' ')}: top ${average(top,k).toFixed(1)}, bottom ${average(bottom,k).toFixed(1)}`).join('; ');
  const breakdown=(key:'entry_tag'|'exit_reason')=> {
    const totals=new Map<string,number>();
    trades.forEach(t=>totals.set(t[key],(totals.get(t[key])??0)+Number(t.pnl_usd)));
    const sorted=[...totals].sort((a,b)=>b[1]-a[1] || a[0].localeCompare(b[0]));
    return sorted.length?`${key.replaceAll('_',' ')} best: ${sorted[0][0]} ($${sorted[0][1].toFixed(2)}); worst: ${sorted[sorted.length-1][0]} ($${sorted[sorted.length-1][1].toFixed(2)})`:'';
  };
  return `${parameters}. ${breakdown('entry_tag')}. ${breakdown('exit_reason')}.`;
}
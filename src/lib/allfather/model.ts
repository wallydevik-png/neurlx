import { z } from 'zod';
import { BOT_DEFAULTS, type BotParams, type Account, type PaperPosition, type PaperTrade } from '../arena/model';
export type FatherKind = 'alpha' | 'beta';
export const LIMIT_DEFAULTS = { max_capital_sol: 0.1, max_position_sol: 0.025, max_open_positions: 2, daily_loss_sol: 0.01, drawdown_pct: 10, loss_streak: 3, consensus_n: 2, top_n: 3 };
export const limitsSchema = z.object({max_capital_sol:z.number().positive().max(100),max_position_sol:z.number().positive().max(100),max_open_positions:z.number().int().min(1).max(12),daily_loss_sol:z.number().positive().max(100),drawdown_pct:z.number().positive().max(50),loss_streak:z.number().int().min(1).max(20),consensus_n:z.number().int().min(1).max(8),top_n:z.number().int().min(1).max(8)}).refine(l=>l.max_position_sol<=l.max_capital_sol && l.daily_loss_sol<=l.max_capital_sol && l.consensus_n<=l.top_n,'Limits must fit capital and quorum');
export type Limits = z.infer<typeof limitsSchema>;
export type Evidence = {count:number; expectancy:number; expectancyPct:number; controlCount:number; controlExpectancyPct:number; eligible:boolean; since:string|null; reason:string};
export type Shadow = {account:Account|null; positions:PaperPosition[]; trades:PaperTrade[]; startedAt:string|null; params:BotParams; evidence:Evidence; plans?:Record<string,BotParams>};
export const EMPTY_EVIDENCE:Evidence={count:0,expectancy:0,expectancyPct:0,controlCount:0,controlExpectancyPct:0,eligible:false,since:null,reason:'Needs 100 closed shadow trades'};
export function emptyShadow():Shadow{return {account:null,positions:[],trades:[],startedAt:null,params:{...BOT_DEFAULTS},evidence:{...EMPTY_EVIDENCE}};}
export function evidenceGate(trades:PaperTrade[],control:PaperTrade[],since:string|null):Evidence {
  const end=Math.max(0,...trades.map(t=>Date.parse(t.closed_at)));
  const matched=control.filter(t=>since && Date.parse(t.opened_at)>=Date.parse(since) && Date.parse(t.closed_at)<=end);
  const mean=(ts:PaperTrade[],percent=false)=>ts.length?ts.reduce((sum,t)=>sum+(percent?(t.amount_usd>0?100*t.pnl_usd/t.amount_usd:0):t.pnl_usd),0)/ts.length:0;
  const expectancy=mean(trades),expectancyPct=mean(trades,true),controlExpectancyPct=mean(matched,true);
  const eligible=trades.length>=100 && expectancy>0 && matched.length>=30 && expectancyPct>controlExpectancyPct;
  return {count:trades.length,expectancy,expectancyPct,controlCount:matched.length,controlExpectancyPct,eligible,since,
    reason:trades.length<100?'Needs 100 closed shadow trades':expectancy<=0?'Net expectancy must be positive':matched.length<30?'Needs 30 comparable Control trades':expectancyPct<=controlExpectancyPct?'Must beat comparable Control expectancy':'Qualified for owner review'};
}
export function needsLimitConfirmation(old:Limits,next:Limits){return next.max_capital_sol>old.max_capital_sol || next.max_position_sol>old.max_position_sol || next.max_open_positions>old.max_open_positions || next.daily_loss_sol>old.daily_loss_sol || next.drawdown_pct>old.drawdown_pct || next.loss_streak>old.loss_streak || next.consensus_n<old.consensus_n || next.top_n!==old.top_n;}
export function demotionReason(pnls:number[],capital:number,limits:Limits){
  let balance=capital,peak=capital,drawdown=0,streak=0;
  for(const pnl of pnls){balance+=pnl;peak=Math.max(peak,balance);drawdown=Math.max(drawdown,peak>0?100*(peak-balance)/peak:100);streak=pnl<0?streak+1:0;}
  return drawdown>=limits.drawdown_pct?'drawdown_limit':streak>=limits.loss_streak?'loss_streak_limit':null;
}

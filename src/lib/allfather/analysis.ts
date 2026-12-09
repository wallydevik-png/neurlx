import type { Bot, PaperPosition, PaperTrade, Observation, BotParams } from '../arena/model';
import { entrySafe } from '../arena/model';
import { reentryAllowed, solEntryAllowed } from '../memecoin/exitRules';
import { modeledFill, positionBudget } from '../arena/fills';
import type { Limits, FatherKind } from './model';
export function botProfile(bot:Bot,trades:PaperTrade[]){
  const rows=trades.filter(t=>t.bot_id===bot.id),net=rows.reduce((s,t)=>s+t.pnl_usd,0);
  const groups=(key:'entry_tag'|'exit_reason')=>{
    const buckets=new Map<string,{count:number;net:number;wins:number}>();
    for(const t of rows){const v=buckets.get(t[key])??{count:0,net:0,wins:0};v.count++;v.net+=t.pnl_usd;v.wins+=Number(t.pnl_usd>0);buckets.set(t[key],v);}
    return [...buckets].map(([tag,v])=>({tag,...v,expectancy:v.net/v.count,winRate:100*v.wins/v.count})).sort((a,b)=>b.expectancy-a.expectancy);
  };
  const entries=groups('entry_tag'),exits=groups('exit_reason');let wins=0,losses=0,maxWins=0,maxLosses=0;
  for(const t of [...rows].sort((a,b)=>Date.parse(a.closed_at)-Date.parse(b.closed_at))){wins=t.pnl_usd>0?wins+1:0;losses=t.pnl_usd<0?losses+1:0;maxWins=Math.max(maxWins,wins);maxLosses=Math.max(maxLosses,losses);}
  return {botId:bot.id,name:bot.name,count:rows.length,net,expectancy:rows.length?net/rows.length:0,winRate:rows.length?100*rows.filter(t=>t.pnl_usd>0).length/rows.length:0,maxWinStreak:maxWins,maxLossStreak:maxLosses,
    strengths:entries.filter(v=>v.expectancy>0).slice(0,3),weaknesses:[...entries].reverse().filter(v=>v.expectancy<0).slice(0,3),entries,exits,
    regimes:{status:'unavailable',reason:'Historical arena trades do not record market regime; no inferred regime evidence is used'}};
}
export type Study = {bots:Bot[]; positions:PaperPosition[]; trades:PaperTrade[]; ranking:string[]; championIds:string[]; solChange:number|null; now:number; liveMinLiquidity:number; paperLossPct:number; liveLossSol:number; lossLimit:number; cooldownMinutes:number; solUsd:number|null; accounts:Record<string,number>; cash:Record<string,number>; rugLimits:{top1:number;top10:number;roundTrip:number}; live:Record<string,unknown>};
export function botWouldEnter(bot:Bot,c:Observation,study:Study){
  const p=bot.params,own=study.positions.filter(v=>v.bot_id===bot.id),active=own.filter(v=>v.status==='open'||v.status==='pending');
  if(!entrySafe(c)||c.score<p.min_score||c.liquidity<study.liveMinLiquidity||active.length>=p.max_open_positions||active.some(v=>v.mint===c.mint)||!solEntryAllowed(study.solChange,p))return false;
  if(!c.rugMetrics || (c.rugMetrics.top1HolderPct??100)>study.rugLimits.top1 || (c.rugMetrics.top10HolderPct??100)>study.rugLimits.top10 || (c.rugMetrics.roundTripLossPct??100)>study.rugLimits.roundTrip)return false;
  const cash=(study.cash[bot.id]??0)-active.filter(v=>v.status==='pending').reduce((sum,v)=>sum+v.amount_usd,0);
  const size=Math.min(positionBudget(study.accounts[bot.id]??0,cash,c.liquidity,p.position_pct_of_equity,p.max_position_pct_of_liquidity),bot.role==='control'&&p.control_buy_amount_sol!=null?p.control_buy_amount_sol*(study.solUsd??0):Infinity);
  if(study.solUsd===null || !(size>1) || !modeledFill('buy',size,c.price,c.liquidity,study.solUsd))return false;
  const recent=study.trades.filter(t=>t.bot_id===bot.id && Date.parse(t.closed_at)>=study.now-86400000).sort((a,b)=>Date.parse(b.closed_at)-Date.parse(a.closed_at));
  const pnl=recent.reduce((s,t)=>s+t.pnl_usd,0),cap=bot.role==='control'?study.liveLossSol*(study.solUsd??0):(study.accounts[bot.id]??0)*study.paperLossPct/100;
  if(!(cap>0)||pnl<=-cap)return false;
  if(recent.length>=study.lossLimit && recent.slice(0,study.lossLimit).every(t=>t.pnl_usd<0) && study.now-Date.parse(recent[0]?.closed_at??'')<study.cooldownMinutes*60000)return false;
  const last=own.filter(v=>v.mint===c.mint && v.status==='closed').sort((a,b)=>Date.parse(b.closed_at??'')-Date.parse(a.closed_at??''))[0];
  return !last || reentryAllowed(Date.parse(last.closed_at??''),last.exit_reason??'',study.now,p);
}
export function studyDecision(kind:FatherKind,c:Observation,study:Study,limits:Limits){
  const ids=kind==='alpha'?study.ranking.slice(0,limits.top_n):study.championIds.slice(0,1);
  const bots=ids.map(id=>study.bots.find(b=>b.id===id && b.status==='active')).filter((b):b is Bot=>Boolean(b));
  const votes=bots.map(bot=>({id:bot.id,name:bot.name,agrees:botWouldEnter(bot,c,study),profile:botProfile(bot,study.trades)}));
  const agreeing=votes.filter(v=>v.agrees),approved=kind==='alpha'?bots.length>=limits.consensus_n && agreeing.length>=limits.consensus_n:bots.length===1 && agreeing.length===1;
  return {approved,kind,sharedScan:true,score:c.score,rugPassed:c.rugPassed,votes,agreement:agreeing.length,considered:bots.length,required:kind==='alpha'?limits.consensus_n:1,
    reason:approved?'approved':bots.length===0?(kind==='beta'?'no_qualified_champion':'no_ranked_bots'):'insufficient_agreement',params:bots.find(b=>agreeing.some(v=>v.id===b.id))?.params??null};
}
// Selected strategy can only tighten live thresholds; existing live exit decisions are always evaluated independently.
export function tightenParams(live:BotParams,chosen:BotParams|null):BotParams {
  if(!chosen)return {...live};
  return {...live,min_score:Math.max(live.min_score,chosen.min_score),max_open_positions:Math.min(live.max_open_positions,chosen.max_open_positions),
    stop_loss_pct:Math.min(live.stop_loss_pct,chosen.stop_loss_pct),take_profit_pct:Math.min(live.take_profit_pct,chosen.take_profit_pct),trailing_stop_pct:Math.min(live.trailing_stop_pct,chosen.trailing_stop_pct),
    enhanced_rules_enabled:live.enhanced_rules_enabled||chosen.enhanced_rules_enabled,time_stop_minutes:Math.min(live.time_stop_minutes,chosen.time_stop_minutes),
    time_stop_flat_pct:Math.max(live.time_stop_flat_pct,chosen.time_stop_flat_pct),breakeven_trigger_pct:Math.min(live.breakeven_trigger_pct,chosen.breakeven_trigger_pct),breakeven_buffer_pct:Math.max(live.breakeven_buffer_pct,chosen.breakeven_buffer_pct),
    reentry_cooldown_minutes:Math.max(live.reentry_cooldown_minutes,chosen.reentry_cooldown_minutes),stop_loss_reentry_cooldown_minutes:Math.max(live.stop_loss_reentry_cooldown_minutes,chosen.stop_loss_reentry_cooldown_minutes),sol_gate_pct:Math.max(live.sol_gate_pct,chosen.sol_gate_pct)};
}

import type { SupabaseClient } from '@supabase/supabase-js';
import { BOT_DEFAULTS, type Bot, type Account, type PaperPosition, type PaperTrade, type Observation } from './model';
import { advanceBot } from './cycle';
import { measure, rankBots, compareBots, type Metrics } from './metrics';
import { championEligible, evolutionPlan, mutateParams } from './evolution';
import { paperDailyLossBlocked, PAPER_DAILY_LOSS_PCT } from './risk';
/* eslint-disable @typescript-eslint/no-explicit-any */
type DB=SupabaseClient<any,any,any>;
export async function readRows(db:DB,table:string,userId:string,deadline:number, since?:{column:string;value:string}) {
  const rows:any[]=[];
  for(let offset=0;;offset+=1000) {
    if(Date.now()>=deadline)throw new Error('paper_infrastructure:read_deadline');
    let query=db.from(table).select('*').eq('user_id',userId).order(table==='paper_bot_accounts'?'bot_id':'id').range(offset,offset+999);
    if(since)query=query.gte(since.column,since.value);
    const {data,error}=await query;
    if(error)throw new Error(`paper_infrastructure:${table}:${error.message}`);
    rows.push(...(data??[]));if((data??[]).length<1000)return rows;
    if(rows.length>=20000)throw new Error('paper_infrastructure:history_budget');
  }
}
export async function runPaperUser(db:DB,userId:string,candidates:Observation[],market:Record<string,{price:number;liquidity:number}>,
  solUsd:number|null,solChange:number|null,deadline:number) {
  const {data:state,error}=await db.from('paper_arena_settings').select('*').eq('user_id',userId).single();
  if(error)throw new Error(`paper_infrastructure:settings:${error.message}`);
  if(!state.arena_enabled)return {skipped:'paused'};
  const now=Date.now(), stamp=new Date(now).toISOString();
  const windowStart=now-24*3600000;
  const [botsRaw,accountsRaw,positionsRaw,tradesRaw,curvesRaw,liveResult,previousResult]=await Promise.all([
    readRows(db,'paper_bots',userId,deadline),readRows(db,'paper_bot_accounts',userId,deadline),
    readRows(db,'paper_bot_positions',userId,deadline),
    readRows(db,'paper_bot_trades',userId,deadline,{column:'closed_at',value:new Date(windowStart).toISOString()}),
    readRows(db,'paper_bot_snapshots',userId,deadline,{column:'created_at',value:new Date(windowStart).toISOString()}),
    db.from('memecoin_settings').select('*').eq('user_id',userId).maybeSingle(),
    db.from('paper_bot_assessments').select('*').eq('user_id',userId).order('period_end',{ascending:false}).limit(1),
  ]);
  if(liveResult.error || previousResult.error)throw new Error('paper_infrastructure:assessment_read');
  const bots=(botsRaw as Bot[]).filter(b=>b.status==='active');
  const accounts=accountsRaw as Account[]; let positions=positionsRaw as PaperPosition[];
  const freshTrades:PaperTrade[]=[];const updatedAccounts:Account[]=[];
  const live=liveResult.data;
  for(const bot of bots) {
    if(bot.role==='control' && live) {
      const next={...BOT_DEFAULTS};
      for(const key of Object.keys(next)) if(key in live)(next as unknown as Record<string,unknown>)[key]=live[key];
      bot.params={...next,control_buy_amount_sol:Number(live.buy_amount_sol)}; // Control mirrors live settings; never mutate or retire it.
    }
    const account=accounts.find(a=>a.bot_id===bot.id);if(!account)throw new Error('paper_infrastructure:account_missing');
    const recent=(tradesRaw as PaperTrade[]).filter(t=>t.bot_id===bot.id).sort((a,b)=>Date.parse(b.closed_at)-Date.parse(a.closed_at));
    const dailyPnl=recent.reduce((a,t)=>a+Number(t.pnl_usd),0);
    const lossLimit=Number(live?.consecutive_loss_limit??3);
    const lossStreak=recent.length>=lossLimit && recent.slice(0,lossLimit).every(t=>t.pnl_usd<0);
    const cooling=lossStreak && now-Date.parse(recent[0].closed_at)<Number(live?.cooldown_minutes??120)*60000;
    const dailyBlocked=bot.role==='control'
      ? solUsd!==null && dailyPnl<=-Math.abs(Number(live?.max_daily_loss_sol??0.25))*solUsd
      : paperDailyLossBlocked(Number(account.equity_usd),dailyPnl,Number(state.paper_daily_loss_pct??PAPER_DAILY_LOSS_PCT));
    const allowed=cooling||dailyBlocked?[]:candidates.filter(c=>c.liquidity>=Number(live?.min_liquidity_usd??25000)
      && (!c.rugMetrics || ((c.rugMetrics.top1HolderPct??100)<=Number(live?.rugcheck_top1_max_pct??20)
        && (c.rugMetrics.top10HolderPct??100)<=Number(live?.rugcheck_top10_max_pct??50)
        && (c.rugMetrics.roundTripLossPct??100)<=Number(live?.rugcheck_roundtrip_loss_max_pct??25))));
    const result=advanceBot(bot,account,positions,allowed,market,solUsd,solChange,now,()=>crypto.randomUUID());
    positions=result.positions;updatedAccounts.push(result.account);freshTrades.push(...result.trades);
  }
  const lastSnapshot=curvesRaw.reduce((latest,row)=>Math.max(latest,Date.parse(row.created_at)),0);
  const snapshotDue=now-lastSnapshot>=60000;
  const snapshots=snapshotDue?updatedAccounts.map(a=>({id:crypto.randomUUID(),user_id:userId,bot_id:a.bot_id,equity_usd:a.equity_usd,created_at:stamp})):[];
  const payload:any={bots,accounts:updatedAccounts.map(a=>({...a,user_id:userId})),positions:positions.filter(p=>bots.some(b=>b.id===p.bot_id)),trades:freshTrades,
    snapshots,assessments:[],events:[],champions:[]};
  if(!state.last_assessment_at || now-Date.parse(state.last_assessment_at)>=Number(state.assessment_interval_hours)*3600000) {
    const trades=[...tradesRaw,...freshTrades] as PaperTrade[];const metrics:Record<string,Metrics>={};
    for(const bot of bots) {
      const curve=[...curvesRaw,...snapshots].filter(s=>s.bot_id===bot.id);
      const account=accounts.find(a=>a.bot_id===bot.id);
      if(Date.parse(bot.created_at)>=windowStart && account)curve.unshift({equity_usd:Number(account.starting_balance_usd),created_at:bot.created_at});
      metrics[bot.id]=measure(trades.filter(t=>t.bot_id===bot.id),curve,windowStart,now,
        positions.filter(p=>p.bot_id===bot.id && p.status==='open').map(p=>({openedAt:Date.parse(p.opened_at??p.created_at),closedAt:now})));
    }
    const ranking=rankBots(bots,metrics);const previous=previousResult.data?.[0];
    const control=bots.find(b=>b.role==='control');const championIds:string[]=[];
    for(const bot of bots.filter(b=>b.role!=='control')) {
      const lifetime=positions.filter(p=>p.bot_id===bot.id && p.status==='closed').length;
      if(championEligible(bot.id,ranking,previous?.ranking??[],metrics[bot.id],previous?.metrics?.[bot.id],lifetime,control?metrics[control.id]:undefined)) {
        championIds.push(bot.id);payload.champions.push({bot_id:bot.id,user_id:userId,params:bot.params,evidence:{...metrics[bot.id],lifetimeTrades:lifetime,control:control?metrics[control.id]:null},created_at:stamp});
      }
    }
    payload.assessments.push({id:crypto.randomUUID(),user_id:userId,period_start:new Date(windowStart).toISOString(),period_end:stamp,
      metrics,ranking,comparison:compareBots(bots,ranking,trades),champion_ids:championIds});
    payload.last_assessment_at=stamp;
    const plan=evolutionPlan(bots,ranking,metrics,state.last_evolution_at?Date.parse(state.last_evolution_at):null,now,Number(state.evolution_min_hours));
    // Never abandon an open or queued position merely to improve a leaderboard.
    const retire=plan.retire.filter(b=>!positions.some(p=>p.bot_id===b.id && ['pending','open'].includes(p.status)));
    for(let i=0;i<retire.length;i++) {
      const old=retire[i];old.status='retired';old.retired_at=stamp;
      const parent=plan.parents[i%plan.parents.length];const second=plan.parents.length>1?plan.parents[(i+1)%plan.parents.length]:null;
      const child:Bot={...parent,id:crypto.randomUUID(),name:`Generation ${parent.generation+1} · ${parent.name.split(' · ').at(-1)}`,role:'evolved',
        generation:parent.generation+1,parent_ids:[parent.id,...(second?[second.id]:[])],params:mutateParams(parent.params,second?.params??null,Math.random),
        status:'active',created_at:stamp,retired_at:null};
      payload.bots.push(child);payload.accounts.push({bot_id:child.id,user_id:userId,starting_balance_usd:state.starting_balance_usd,cash_usd:state.starting_balance_usd,
        equity_usd:state.starting_balance_usd,peak_equity_usd:state.starting_balance_usd,updated_at:stamp});
      payload.events.push({id:crypto.randomUUID(),user_id:userId,kind:'evolution',created_at:stamp,
        details:{retired:old.id,spawned:child.id,parents:child.parent_ids,params:child.params}});
    }
    if(retire.length)payload.last_evolution_at=stamp;
  }
  if(Date.now()>=deadline)return {skipped:'deadline_before_commit'};
  const {data:committed,error:commitError}=await db.rpc('commit_paper_cycle',{_user_id:userId,_revision:state.revision,_payload:payload});
  if(commitError)throw new Error(`paper_infrastructure:commit:${commitError.message}`);
  return {committed:Boolean(committed),bots:bots.length,trades:freshTrades.length,pending:positions.filter(p=>p.status==='pending').length};
}
import type { SupabaseClient } from '@supabase/supabase-js';
import { advanceBot } from '../arena/cycle';
import { BOT_DEFAULTS, type Bot, type BotParams, type Observation } from '../arena/model';
import { emptyShadow, evidenceGate, limitsSchema, type Shadow, type FatherKind } from './model';
import { botProfile, studyDecision, tightenParams } from './analysis';
import { readStudy } from './study.server';
/* eslint-disable @typescript-eslint/no-explicit-any */
type DB=SupabaseClient<any,any,any>;
export async function runFatherShadow(db:DB,userId:string,candidates:Observation[],market:Record<string,{price:number;liquidity:number}>,solUsd:number|null,solChange:number|null,deadline:number){
  const [controls,fathers]=await Promise.all([db.from('allfather_settings').select('*').eq('user_id',userId).single(),db.from('allfather_observers').select('*').eq('user_id',userId)]);
  if(controls.error||fathers.error)throw new Error('allfather_infrastructure:controls');
  if(solUsd===null || !(solUsd>0))return {skipped:'chain_market_unavailable'};
  const study=await readStudy(db,userId,deadline,solUsd,solChange),now=Date.now(),stamp=new Date(now).toISOString();
  const payload:{observers:any[];decisions:any[]}={observers:[],decisions:[]};
  const live={...BOT_DEFAULTS,...study.live} as BotParams;
  const control=study.bots.find(b=>b.role==='control'&&b.status==='active');
  for(const father of fathers.data??[]){
    const limits=limitsSchema.parse(father.limits),shadow={...emptyShadow(),...father.shadow} as Shadow;
    if(shadow.trades.length>=5000)throw new Error('allfather_infrastructure:shadow_history_budget');
    if(!shadow.account){const capital=limits.max_capital_sol*solUsd;shadow.startedAt=stamp;shadow.account={bot_id:father.id,starting_balance_usd:capital,cash_usd:capital,equity_usd:capital,peak_equity_usd:capital,updated_at:stamp};}
    const decisions=candidates.map(c=>({candidate:c,decision:studyDecision(father.kind as FatherKind,c,study,limits)}));
    const chosen=decisions.find(d=>d.decision.approved)?.decision.params??shadow.params;
    const params={...tightenParams(live,chosen),position_pct_of_equity:100*limits.max_position_sol/limits.max_capital_sol,max_open_positions:Math.min(live.max_open_positions,limits.max_open_positions),max_position_pct_of_liquidity:Math.min(1,chosen?.max_position_pct_of_liquidity??1)};
    const daily=shadow.trades.filter(t=>Date.parse(t.closed_at)>=now-86400000).reduce((s,t)=>s+t.pnl_usd,0);
    const recent=[...shadow.trades].sort((a,b)=>Date.parse(b.closed_at)-Date.parse(a.closed_at));
    const cooling=recent.length>=limits.loss_streak&&recent.slice(0,limits.loss_streak).every(t=>t.pnl_usd<0)&&now-Date.parse(recent[0]?.closed_at??'')<study.cooldownMinutes*60000;
    const blocked=daily<=-Math.min(limits.daily_loss_sol,study.liveLossSol)*solUsd||cooling;
    // Freeze each position's exit policy on entry. Closed history is retained for evidence.
    const plans=shadow.plans??{},positions=shadow.positions;let account=shadow.account;const freshTrades=[];
    const updated=[];
    for(const pos of positions){
      const bot:Bot={id:father.id,user_id:userId,name:`All-Father ${father.kind}`,role:'seed',params:plans[pos.id]??shadow.params,generation:0,parent_ids:[],status:'active',created_at:shadow.startedAt??stamp,retired_at:null};
      const allowed=blocked?[]:decisions.filter(d=>d.decision.approved).map(d=>d.candidate);
      // Existing positions are advanced without opening additional positions in this pass.
      const r=advanceBot({...bot,params:{...bot.params,max_open_positions:0}},account,[pos],allowed.filter(c=>c.mint===pos.mint),market,solUsd,solChange,now,()=>crypto.randomUUID());
      account=r.account;updated.push(...r.positions);freshTrades.push(...r.trades);
    }
    const bot:Bot={id:father.id,user_id:userId,name:`All-Father ${father.kind}`,role:'seed',params,generation:0,parent_ids:[],status:'active',created_at:shadow.startedAt??stamp,retired_at:null};
    const approved=blocked?[]:decisions.filter(d=>d.decision.approved).map(d=>d.candidate);
    // Cap nominal size in USD at the current SOL equivalent, not at gains on the shadow account.
    const sizeCapped={...bot,params:{...params,position_pct_of_equity:Math.min(params.position_pct_of_equity,100*limits.max_position_sol*solUsd/Math.max(account.equity_usd,1))}};
    account.equity_usd=account.cash_usd+updated.filter(p=>p.status==='open').reduce((sum,p)=>sum+p.tokens*(market[p.mint]?.price??p.entry_price_usd),0);
    const result=advanceBot(sizeCapped,account,updated,approved,market,solUsd,solChange,now,()=>crypto.randomUUID(),false);
    shadow.account=result.account;shadow.positions=result.positions;shadow.trades.push(...freshTrades,...result.trades);
    for(const p of shadow.positions)if(!plans[p.id])plans[p.id]=params;
    shadow.plans=plans;shadow.params=params;
    shadow.evidence=evidenceGate(shadow.trades,control?study.trades.filter(t=>t.bot_id===control.id):[],shadow.startedAt);
    for(const d of decisions)payload.decisions.push({id:crypto.randomUUID(),father_id:father.id,mint:d.candidate.mint,symbol:d.candidate.symbol,mode:'shadow',approved:d.decision.approved&&!blocked,reason:blocked?'shadow_risk_cooldown':d.decision.reason,evidence:{...d.decision,solChange,limits},outcome:{status:shadow.positions.find(p=>p.mint===d.candidate.mint&&['pending','open'].includes(p.status))?.status??'not_entered'},created_at:stamp});
    for(const t of [...freshTrades,...result.trades])payload.decisions.push({id:crypto.randomUUID(),father_id:father.id,mint:t.mint,symbol:t.symbol,mode:'shadow',approved:true,reason:'shadow_trade_closed',evidence:{positionId:t.position_id},outcome:t,created_at:stamp});
    payload.observers.push({id:father.id,shadow,evidence:shadow.evidence,profiles:study.bots.filter(b=>b.status==='active').map(b=>botProfile(b,study.trades))});
  }
  if(Date.now()>=deadline)return {skipped:'deadline_before_commit'};
  const {data,error}=await db.rpc('commit_allfather_cycle',{_user_id:userId,_revision:controls.data.revision,_payload:payload});
  if(error)throw new Error('allfather_infrastructure:commit');
  return {committed:Boolean(data),observers:payload.observers.length,decisions:payload.decisions.length};
}

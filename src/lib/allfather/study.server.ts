// Read-only observer access. This module has no arena writes or custody capabilities.
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Bot, PaperPosition, PaperTrade } from '../arena/model';
import type { Study } from './analysis';
/* eslint-disable @typescript-eslint/no-explicit-any */
type DB=SupabaseClient<any,any,any>;
async function history(db:DB,table:string,userId:string,deadline:number){
  const rows:any[]=[];
  for(let offset=0;offset<20000;offset+=1000){
    if(Date.now()>=deadline)throw new Error('allfather_infrastructure:study_deadline');
    const {data,error}=await db.from(table).select('*').eq('user_id',userId).order('id').range(offset,offset+999);
    if(error)throw new Error('allfather_infrastructure:study_read');
    rows.push(...(data??[]));if((data??[]).length<1000)return rows;
  }
  throw new Error('allfather_infrastructure:history_budget');
}
export async function readStudy(db:DB,userId:string,deadline:number,solUsd:number|null,solChange:number|null):Promise<Study>{
  const [b,p,t,a,live,arena]=await Promise.all([
    history(db,'paper_bots',userId,deadline),history(db,'paper_bot_positions',userId,deadline),history(db,'paper_bot_trades',userId,deadline),
    db.from('paper_bot_accounts').select('*').eq('user_id',userId).limit(1000),db.from('memecoin_settings').select('*').eq('user_id',userId).single(),db.from('paper_arena_settings').select('*').eq('user_id',userId).single(),
  ]);
  if(a.error||live.error||arena.error)throw new Error('allfather_infrastructure:study_settings');
  const {data:latest,error}=await db.from('paper_bot_assessments').select('*').eq('user_id',userId).order('period_end',{ascending:false}).limit(1).maybeSingle();
  if(error)throw new Error('allfather_infrastructure:assessment');
  // An old ranking is not fresh evidence. No fabricated provisional ranks.
  const fresh=latest && Date.now()-Date.parse(latest.period_end)<Math.max(12,Number(arena.data.assessment_interval_hours)*2)*3600000;
  return {bots:b as Bot[],positions:p as PaperPosition[],trades:t as PaperTrade[],ranking:fresh?latest.ranking as string[]:[],championIds:fresh?latest.champion_ids:[],
    solUsd,solChange,now:Date.now(),liveMinLiquidity:Number(live.data.min_liquidity_usd),paperLossPct:Number(arena.data.paper_daily_loss_pct??2),liveLossSol:Number(live.data.max_daily_loss_sol),lossLimit:Number(live.data.consecutive_loss_limit??3),cooldownMinutes:Number(live.data.cooldown_minutes??120),
    accounts:Object.fromEntries((a.data??[]).map((r:any)=>[r.bot_id,Number(r.equity_usd)])),cash:Object.fromEntries((a.data??[]).map((r:any)=>[r.bot_id,Number(r.cash_usd)])),
    rugLimits:{top1:Number(live.data.rugcheck_top1_max_pct),top10:Number(live.data.rugcheck_top10_max_pct),roundTrip:Number(live.data.rugcheck_roundtrip_loss_max_pct)},live:live.data};
}

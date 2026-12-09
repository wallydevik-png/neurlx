// Additional decision/limit layer only. Signing and custody remain in the existing live engine.
import type { SupabaseClient } from '@supabase/supabase-js';
import type { MemeCandidate } from '../memecoin/scanner.server';
import type { MemeSettings } from '../memecoin/engine.server';
import { BOT_DEFAULTS, type BotParams } from '../arena/model';
import { demotionReason, limitsSchema } from './model';
import { tightenParams } from './analysis';
/* eslint-disable @typescript-eslint/no-explicit-any */
type DB=SupabaseClient<any,any,any>;
export type FatherApproval={claimId:string;fatherId:string;decisionId:string;settings:MemeSettings;modelImpact:number};
export async function reconcileFatherClaims(db:DB,userId:string){
  const {data:claims,error}=await db.from('allfather_live_claims').select('*').eq('user_id',userId).eq('status','open').limit(100);
  if(error)throw new Error('allfather_infrastructure:claims');
  for(const claim of claims??[]){
    const {data:position,error:e}=await db.from('memecoin_positions').select('status,pnl_sol,closed_at,exit_tx').eq('user_id',userId).eq('id',claim.position_id).single();
    if(e)throw new Error('allfather_infrastructure:position');
    if(position.status==='closed'){
      const {error:write}=await db.from('allfather_live_claims').update({status:'closed',pnl_sol:position.pnl_sol,closed_at:position.closed_at}).eq('id',claim.id).eq('user_id',userId);
      if(write)throw new Error('allfather_infrastructure:claim_close');
      await db.from('allfather_decisions').update({outcome:{status:'closed',positionId:claim.position_id,pnlSol:position.pnl_sol,signature:position.exit_tx,modeledImpactPct:claim.model_impact_pct,quotedLiveImpactPct:claim.actual_impact_pct}}).eq('id',claim.decision_id).eq('user_id',userId);
    }
  }
  const {data:fathers,error:read}=await db.from('allfather_observers').select('*').eq('user_id',userId).eq('mode','live');
  if(read)throw new Error('allfather_infrastructure:demotion_read');
  for(const father of fathers??[]){
    const {data:closed,error:e}=await db.from('allfather_live_claims').select('pnl_sol').eq('user_id',userId).eq('father_id',father.id).eq('status','closed').gte('created_at',father.live_since).order('closed_at');
    if(e)throw new Error('allfather_infrastructure:demotion_history');
    const reason=demotionReason((closed??[]).map((r:any)=>Number(r.pnl_sol??0)),Number(father.limits.max_capital_sol),limitsSchema.parse(father.limits));
    if(reason){
      const {error:write}=await db.from('allfather_observers').update({mode:'shadow',demotion_reason:reason}).eq('id',father.id).eq('user_id',userId);
      if(write)throw new Error('allfather_infrastructure:demotion');
      await db.from('allfather_decisions').insert({user_id:userId,father_id:father.id,mode:'control',reason,evidence:{closedTrades:closed?.length??0}});
    }
  }
}
export async function approveFatherEntry(db:DB,userId:string,c:MemeCandidate,s:MemeSettings):Promise<FatherApproval|null>{
  await reconcileFatherClaims(db,userId);
  const [controls,fathers]=await Promise.all([db.from('allfather_settings').select('*').eq('user_id',userId).single(),db.from('allfather_observers').select('*').eq('user_id',userId).eq('mode','live').order('kind')]);
  if(controls.error||fathers.error)throw new Error('allfather_infrastructure:live_controls');
  if(controls.data.killed)return null;
  for(const father of fathers.data??[]){
    const limits=limitsSchema.parse(father.limits);
    // Use the same pre-paper snapshot as the independent shadow cycle, not a second correlated vote after fills.
    const {data:shadow,error}=await db.from('allfather_decisions').select('*').eq('user_id',userId).eq('father_id',father.id).eq('mint',c.mint).eq('mode','shadow').gte('created_at',new Date(Date.now()-120000).toISOString()).order('created_at',{ascending:false}).limit(1).maybeSingle();
    if(error)throw new Error('allfather_infrastructure:decision_read');
    if(!shadow?.approved)continue;
    const selected=shadow.evidence?.params as BotParams|null;
    const params=tightenParams({...BOT_DEFAULTS,...s},selected);
    const settings={...s,...params,buy_amount_sol:Math.min(s.buy_amount_sol,limits.max_position_sol),max_open_positions:Math.min(s.max_open_positions,limits.max_open_positions),max_daily_loss_sol:Math.min(s.max_daily_loss_sol,limits.daily_loss_sol)};
    if(c.score<settings.min_score)continue;
    const modelImpact=100*settings.buy_amount_sol*Number(shadow.evidence?.solUsd??0)/(c.liquidityUsd/2+settings.buy_amount_sol*Number(shadow.evidence?.solUsd??0));
    const {data:decision,error:write}=await db.from('allfather_decisions').insert({user_id:userId,father_id:father.id,mint:c.mint,symbol:c.symbol,mode:'live',approved:true,reason:'post_live_gates_approval',evidence:{...shadow.evidence,sourceDecision:shadow.id,limits,params,amountSol:settings.buy_amount_sol}}).select('id').single();
    if(write)throw new Error('allfather_infrastructure:audit');
    const {data:claim,error:claimError}=await db.rpc('claim_allfather_live',{_user_id:userId,_father_id:father.id,_decision_id:decision.id,_mint:c.mint,_amount:settings.buy_amount_sol,_params:params,_model_impact:modelImpact});
    if(claimError)throw new Error('allfather_infrastructure:claim');
    if(claim)return {claimId:claim,fatherId:father.id,decisionId:decision.id,settings,modelImpact};
    await db.from('allfather_decisions').update({approved:false,reason:'live_limits_or_kill_switch'}).eq('id',decision.id).eq('user_id',userId);
  }
  return null;
}
export async function releaseFatherClaim(db:DB,userId:string,approval:FatherApproval,reason:string){
  const {error}=await db.from('allfather_live_claims').update({status:'released',closed_at:new Date().toISOString()}).eq('id',approval.claimId).eq('user_id',userId).eq('status','pending');
  if(error)throw new Error('allfather_infrastructure:claim_release');
  await db.from('allfather_decisions').update({outcome:{status:'failed',reason}}).eq('id',approval.decisionId).eq('user_id',userId);
}
export async function assertFatherSubmission(db:DB,userId:string,approval:FatherApproval){
  const [controls,father,claim,global]=await Promise.all([db.from('allfather_settings').select('killed').eq('user_id',userId).single(),db.from('allfather_observers').select('mode,limits').eq('id',approval.fatherId).eq('user_id',userId).single(),db.from('allfather_live_claims').select('status,amount_sol').eq('id',approval.claimId).eq('user_id',userId).single(),db.from('automation_settings').select('kill_switch_active,live_kill_until').eq('user_id',userId).single()]);
  if([controls,father,claim,global].some(r=>r.error))throw new Error('allfather_infrastructure:submission_state');
  if(controls.data.killed||father.data.mode!=='live'||claim.data.status!=='pending'||global.data.kill_switch_active||(global.data.live_kill_until&&Date.parse(global.data.live_kill_until)>Date.now())||Number(claim.data.amount_sol)>Number(father.data.limits.max_position_sol))throw new Error('allfather_entry_halted');
}

import { createServerFn } from '@tanstack/react-start';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { queryOptions } from '@tanstack/react-query';
import { z } from 'zod';
import type { Bot,Account,PaperPosition,PaperTrade } from './arena/model';
import type { Metrics } from './arena/metrics';
import { paperDailyLossSchema } from './arena/risk';
export const getArena=createServerFn({method:'GET'}).middleware([requireSupabaseAuth]).handler(async({context})=>{
  const {supabase:db,userId}=context;
  const results=await Promise.all([
    db.from('paper_arena_settings').select('*').eq('user_id',userId).single(),
    db.from('paper_bots').select('*').eq('user_id',userId).order('created_at',{ascending:false}).limit(200),
    db.from('paper_bot_accounts').select('*').eq('user_id',userId).limit(200),
    db.from('paper_bot_positions').select('*').eq('user_id',userId).in('status',['pending','open']).limit(200),
    db.from('paper_bot_trades').select('*').eq('user_id',userId).order('closed_at',{ascending:false}).limit(500),
    db.from('paper_bot_snapshots').select('*').eq('user_id',userId).order('created_at',{ascending:false}).limit(1000),
    db.from('paper_bot_assessments').select('*').eq('user_id',userId).order('period_end',{ascending:false}).limit(1),
    db.from('paper_arena_events').select('*').eq('user_id',userId).order('created_at',{ascending:false}).limit(100),
    db.from('paper_arena_champions').select('*').eq('user_id',userId).order('created_at',{ascending:false}).limit(30),
    db.from('memecoin_settings').select('*').eq('user_id',userId).maybeSingle(),
  ]);
  const error=results.find(r=>r.error)?.error;if(error)throw new Error(error.message);
  const [settings,bots,accounts,positions,trades,snapshots,assessments,events,champions,live]=results;
  return {settings:settings.data,bots:bots.data as unknown as Bot[],accounts:accounts.data as unknown as Account[],
    positions:positions.data as unknown as PaperPosition[],trades:trades.data as unknown as PaperTrade[],snapshots:snapshots.data??[],
    assessment:assessments.data?.[0]?{...assessments.data[0],metrics:assessments.data[0].metrics as unknown as Record<string,Metrics>,ranking:assessments.data[0].ranking as unknown as string[]}:null,
    events:events.data??[],champions:champions.data??[],live:live.data};
});
export const arenaQuery=queryOptions({queryKey:['paper-arena'],queryFn:()=>getArena(),refetchInterval:30000});
const settingsSchema=z.object({arena_enabled:z.boolean().optional(),starting_balance_usd:z.number().positive().max(1000000).optional(),
  max_bots:z.number().int().min(1).max(12).optional(),assessment_interval_hours:z.number().min(1).max(168).optional(),
  evolution_min_hours:z.number().min(24).max(720).optional(),paper_daily_loss_pct:paperDailyLossSchema.optional()});
export const saveArena=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((d:unknown)=>settingsSchema.parse(d))
  .handler(async({data,context})=>{
    const {supabaseAdmin}=await import('@/integrations/supabase/client.server');
    // Owner-scoped service write: browser roles deliberately cannot change paper records.
    const {data:existing,error:readError}=await context.supabase.from('paper_arena_settings').select('revision').eq('user_id',context.userId).single();
    if(readError)throw new Error(readError.message);
    const {data:row,error}=await supabaseAdmin.from('paper_arena_settings').update({...data,revision:existing.revision+1})
      .eq('user_id',context.userId).eq('revision',existing.revision).select('user_id').maybeSingle();
    if(error)throw new Error(error.message);if(!row)throw new Error('Arena changed during this request; try again');
    return {ok:true};
  });
export const resetArena=createServerFn({method:'POST'}).middleware([requireSupabaseAuth])
  .inputValidator((d:unknown)=>z.object({confirmed:z.literal(true)}).parse(d)).handler(async({context})=>{
    const {supabaseAdmin}=await import('@/integrations/supabase/client.server');
    const {error}=await supabaseAdmin.rpc('reset_paper_arena',{_user_id:context.userId});if(error)throw new Error(error.message);return {ok:true};
  });
export const promoteArenaChampion=createServerFn({method:'POST'}).middleware([requireSupabaseAuth])
  .inputValidator((d:unknown)=>z.object({botId:z.string().uuid(),confirmed:z.literal(true)}).parse(d)).handler(async({data,context})=>{
    const {supabaseAdmin}=await import('@/integrations/supabase/client.server');
    const {error}=await supabaseAdmin.rpc('promote_paper_champion',{_user_id:context.userId,_bot_id:data.botId});
    if(error)throw new Error(error.message);return {ok:true};
  });
export const runArenaNow=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).handler(async({context})=>{
  const {supabaseAdmin}=await import('@/integrations/supabase/client.server');
  const {sharedMemeMarketCycle}=await import('./memecoin/arenaCoordinator.server');
  const result=await sharedMemeMarketCycle(supabaseAdmin,Date.now()+25000,context.userId);
  const paper=await result.paperTask;
  if (!paper.results.some(row=>'committed' in row && row.committed)) throw new Error('Paper cycle did not commit. It may be paused, busy, or waiting for market infrastructure; no fill was recorded.');
  return {results:paper.results};
});

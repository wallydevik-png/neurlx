import { createServerFn } from '@tanstack/react-start';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { queryOptions } from '@tanstack/react-query';
import { z } from 'zod';
import { limitsSchema, emptyShadow, EMPTY_EVIDENCE, type Shadow, type Evidence, type Limits, type FatherKind } from './allfather/model';
import type { botProfile } from './allfather/analysis';
export const getFathers=createServerFn({method:'GET'}).middleware([requireSupabaseAuth]).handler(async({context})=>{
  const db=context.supabase,u=context.userId;
  const [settings,observers,decisions,claims]=await Promise.all([db.from('allfather_settings').select('*').eq('user_id',u).single(),db.from('allfather_observers').select('*').eq('user_id',u).order('kind'),db.from('allfather_decisions').select('*').eq('user_id',u).order('created_at',{ascending:false}).limit(100),db.from('allfather_live_claims').select('*').eq('user_id',u).order('created_at',{ascending:false}).limit(100)]);
  const error=[settings,observers,decisions,claims].find(r=>r.error)?.error;if(error)throw new Error(error.message);
  return {settings:settings.data,observers:(observers.data??[]).map(f=>({...f,kind:f.kind as FatherKind,limits:limitsSchema.parse(f.limits),shadow:{...emptyShadow(),...(f.shadow as object)} as Shadow,evidence:{...EMPTY_EVIDENCE,...(f.evidence as object)} as Evidence,profiles:f.profiles as unknown as ReturnType<typeof botProfile>[]})),decisions:decisions.data??[],claims:claims.data??[]};
});
export const fatherQuery=queryOptions({queryKey:['all-fathers'],queryFn:()=>getFathers(),refetchInterval:30000});
export const updateFather=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((v:unknown)=>z.object({fatherId:z.string().uuid(),revision:z.number().int().nonnegative(),mode:z.enum(['live','shadow']),limits:limitsSchema.optional(),confirmed:z.boolean().default(false)}).parse(v)).handler(async({data,context})=>{
  const {supabaseAdmin}=await import('@/integrations/supabase/client.server');
  // User identity always comes from validated bearer auth, never caller data.
  const {data:ok,error}=await supabaseAdmin.rpc('update_allfather_controls',{_user_id:context.userId,_father_id:data.fatherId,_revision:data.revision,_mode:data.mode,_limits:data.limits??null,_confirmed:data.confirmed,_kill:false});
  if(error)throw new Error(error.message);if(!ok)throw new Error('Controls changed; refresh and try again');return {ok:true};
});
export const stopFathers=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).handler(async({context})=>{
  const {supabaseAdmin}=await import('@/integrations/supabase/client.server');
  const {data:ok,error}=await supabaseAdmin.rpc('update_allfather_controls',{_user_id:context.userId,_father_id:'00000000-0000-0000-0000-000000000000',_revision:0,_mode:'shadow',_limits:null,_confirmed:false,_kill:true});
  if(error)throw new Error(error.message);if(!ok)throw new Error('Observer controls unavailable');return {ok:true};
});
export const fatherHistory=createServerFn({method:'GET'}).middleware([requireSupabaseAuth]).inputValidator((v:unknown)=>z.object({fatherId:z.string().uuid(),offset:z.number().int().min(0).max(100000)}).parse(v)).handler(async({data,context})=>{
  const {data:rows,error}=await context.supabase.from('allfather_decisions').select('*').eq('user_id',context.userId).eq('father_id',data.fatherId).order('created_at',{ascending:false}).order('id').range(data.offset,data.offset+49);
  if(error)throw new Error(error.message);return rows??[];
});

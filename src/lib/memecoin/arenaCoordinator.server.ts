// Read-only market orchestration lives outside the paper domain. It supplies
// observations, never secrets, signed transactions, or execution capabilities.
import type { SupabaseClient } from '@supabase/supabase-js';
import { refreshSignals, DEFAULTS } from './engine.server';
import { checkMemecoinRug } from './rugcheck.server';
import { marketForMints } from './scanner.server';
import { runPaperUser } from '../arena/engine.server';
import type { Observation } from '../arena/model';
/* eslint-disable @typescript-eslint/no-explicit-any */
type DB=SupabaseClient<any,any,any>;
const SOL='So11111111111111111111111111111111111111112';
export async function sharedMemeMarketCycle(db:DB,deadline:number,onlyUser?:string) {
  const refreshed=await refreshSignals(db);
  const paperTask=(async()=>{
  let arenas=db.from('paper_arena_settings').select('user_id').eq('arena_enabled',true);
  let positions=db.from('paper_bot_positions').select('mint').in('status',['open','pending']);
  if(onlyUser){arenas=arenas.eq('user_id',onlyUser);positions=positions.eq('user_id',onlyUser);}
  const [arenaResult,positionsResult]=await Promise.all([arenas,positions]);
  if(arenaResult.error || positionsResult.error)throw new Error('paper_infrastructure:shared_read');
  const market=await marketForMints([SOL,...refreshed.candidates.map(c=>c.mint),...(positionsResult.data??[]).map((p:any)=>p.mint)],deadline);
  const solUsd=market[SOL]?.price??null,solChange=market[SOL]?.change1h??null;
  const settings={...DEFAULTS};
  // Read defaults without manufacturing a user's wallet; force on-chain checks
  // for paper. User-specific limits can only tighten these observations below.
  settings.rugcheck_enabled=true;
  const observations:Observation[]=[];let checked=0;
  if(!refreshed.scan.stale) for(const c of refreshed.candidates) {
    if(Date.now()>=deadline-12000)break;
    if(c.verdict!=='snipe')continue;
    try {
      const rug=await checkMemecoinRug(db,c,settings);checked++;
      observations.push({mint:c.mint,symbol:c.symbol,price:market[c.mint]?.price??c.priceUsd,
        liquidity:market[c.mint]?.liquidity??c.liquidityUsd,score:c.score,verdict:c.verdict,buySellRatio:c.buySellRatio,
        fdv:c.fdvUsd,reasons:c.reasons,rugPassed:rug.passed,rugMetrics: {
          top1HolderPct:Number(rug.metrics['top1HolderPct']??100),top10HolderPct:Number(rug.metrics['top10HolderPct']??100),
          roundTripLossPct:Number(rug.metrics['roundTripLossPct']??100),
        }});
      await db.from('memecoin_signals').update({rug_check:rug}).eq('mint',c.mint);
    } catch {
      console.warn('[paper] rug-check infrastructure unavailable; candidate deferred');
    }
  }
  const results=[];
  for(const row of arenaResult.data??[]) {
    if(Date.now()>=deadline-1500)break;
    try {results.push({userId:row.user_id,...await runPaperUser(db,row.user_id,observations,market,solUsd,solChange,deadline)});}
    catch {console.warn('[paper] cycle infrastructure failure; no paper commit');results.push({userId:row.user_id,error:'infrastructure_unavailable'});}
  }
  return {results,checked};
  })().catch(() => ({results:[{error:'infrastructure_unavailable'}],checked:0}));
  return {refreshed,paperTask};
}
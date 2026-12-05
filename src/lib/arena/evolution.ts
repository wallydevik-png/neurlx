import { clampParams, PARAM_RANGES, type Bot, type BotParams } from './model';
import type { Metrics } from './metrics';
export function mutateParams(parent: BotParams, second: BotParams | null, random: () => number): BotParams {
  const next={...parent};
  for (const key of Object.keys(PARAM_RANGES)) {
    const k=key as keyof BotParams;
    const a=Number(parent[k]); const b=second?Number(second[k]):a;
    const magnitude=0.1+random()*0.1;
    const blended=random()<0.5?(a+b)/2:a;
    (next as unknown as Record<string,unknown>)[key]=blended*(random()<0.5?1-magnitude:1+magnitude);
  }
  delete next.control_buy_amount_sol;
  return clampParams(next);
}
export function evolutionPlan(bots: Bot[], ranking: string[], metrics: Record<string,Metrics>, last: number | null, now: number, hours: number) {
  if (ranking.length<4 || (last!==null && now-last<Math.max(24,hours)*3600000)) return { retire:[] as Bot[], parents:[] as Bot[] };
  const quarter=Math.max(1,Math.floor(ranking.length/4));
  const parents=bots.filter(b=>ranking.slice(0,quarter).includes(b.id) && metrics[b.id].expectancy>0);
  const retire=bots.filter(b=>ranking.slice(-quarter).includes(b.id) && b.role!=='control' && metrics[b.id].netPnl<0);
  return parents.length?{retire,parents}:{retire:[],parents:[]};
}
export function championEligible(id:string, ranking:string[], previous:string[], current:Metrics, prior:Metrics|undefined,
  lifetimeTrades:number, control:Metrics|undefined) {
  const n=Math.max(1,Math.floor(ranking.length/4)); const p=Math.max(1,Math.floor(previous.length/4));
  return ranking.length>=4 && previous.length>=4 && ranking.slice(0,n).includes(id) && previous.slice(0,p).includes(id)
    && lifetimeTrades>=100 && current.count>=30 && (prior?.count??0)>=30 && current.expectancy>0 && (prior?.expectancy??0)>0
    && !!control && !control.provisional && current.score>control.score;
}
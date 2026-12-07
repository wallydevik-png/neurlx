import {describe,it,expect,vi} from 'vitest';
import {runPaperUser} from './engine.server';
import {BOT_DEFAULTS,type Observation,type PaperPosition} from './model';
function database(){
 let revision=0,commits=0;
 const stamp=new Date().toISOString();
 const tables:Record<string,unknown[]>={paper_arena_settings:[{user_id:'u',arena_enabled:true,revision:0,last_assessment_at:stamp,last_evolution_at:stamp,last_cycle_at:null,assessment_interval_hours:6,evolution_min_hours:24,starting_balance_usd:1000000}],
 paper_bots:[{id:'b',user_id:'u',name:'B',params:BOT_DEFAULTS,role:'seed',generation:0,parent_ids:[],status:'active',created_at:stamp,retired_at:null}],
 paper_bot_accounts:[{bot_id:'b',user_id:'u',cash_usd:1000000,equity_usd:1000000,starting_balance_usd:1000000,peak_equity_usd:1000000,updated_at:stamp}],
 paper_bot_positions:[],paper_bot_trades:[],paper_bot_snapshots:[],memecoin_settings:[],paper_bot_assessments:[]};
 const rpc=vi.fn(async(_name:string,args:{_revision:number;_payload:unknown})=>{
  if(args._revision!==revision)return {data:false,error:null};revision++;commits++;return {data:true,error:null};
 });
 const db={from:(name:string)=>{const q={select:()=>q,eq:()=>q,order:()=>q,range:()=>q,gte:()=>q,limit:()=>q,
  single:async()=>({data:{...(tables[name]?.[0] as object)},error:null}),maybeSingle:async()=>({data:tables[name]?.[0]??null,error:null}),
  then:(resolve:(v:unknown)=>unknown)=>Promise.resolve({data:tables[name]??[],error:null}).then(resolve)};return q;},rpc};
 return {db:db as never,rpc,tables,get commits(){return commits;}};
}
describe('atomic paper engine persistence',()=>{
 it('overlapping cycles submit the same revision and only one can commit',async()=>{
  const mock=database();const results=await Promise.all([runPaperUser(mock.db,'u',[],{},100,0,Date.now()+10000),runPaperUser(mock.db,'u',[],{},100,0,Date.now()+10000)]);
  expect(mock.commits).toBe(1);expect(results.filter(r=>'committed' in r&&r.committed)).toHaveLength(1);
  expect(mock.rpc.mock.calls.map(c=>c[1]._revision)).toEqual([0,0]);
 });
 it('never commits when the deadline expires',async()=>{
  const mock=database();await expect(runPaperUser(mock.db,'u',[],{},100,0,Date.now()-1)).rejects.toThrow('read_deadline');expect(mock.rpc).not.toHaveBeenCalled();
 });
});

describe('paper daily cap engine integration',()=>{
 const candidate:Observation={mint:'m',symbol:'M',price:1,liquidity:100000,score:90,verdict:'snipe',buySellRatio:1,fdv:1000000,reasons:['momentum'],rugPassed:true};
 async function cycle(role:string,pnl:number,cap=2,liveCap=0.25,positions:PaperPosition[]=[]) {
  const mock=database();
  const settings=mock.tables['paper_arena_settings']?.[0];
  if(!settings || typeof settings!=='object')throw new Error('settings missing');
  Object.assign(settings,{paper_daily_loss_pct:cap});
  const bot=mock.tables['paper_bots']?.[0];
  if(!bot || typeof bot!=='object')throw new Error('bot missing');
  Object.assign(bot,{role});
  mock.tables['memecoin_settings']=[{max_daily_loss_sol:liveCap,buy_amount_sol:0.05}];
  mock.tables['paper_bot_trades']=[{bot_id:'b',pnl_usd:pnl,closed_at:new Date(Date.now()-3600000).toISOString()}];
  mock.tables['paper_bot_positions']=positions;
  await runPaperUser(mock.db,'u',[candidate],{m:{price:1,liquidity:100000}},100,0,Date.now()+10000);
  const call=mock.rpc.mock.calls[0];
  if(!call)throw new Error('cycle did not commit');
  return {payload:call[1]._payload as {positions:PaperPosition[]},mock};
 }
 it.each(['seed','evolved'])('%s ignores the live SOL cap for paper entries',async role=>{
  const {payload,mock}=await cycle(role,-259,2,0.001);
  expect(payload.positions.some(p=>p.status==='pending')).toBe(true);
  expect(mock.tables['memecoin_settings']).toEqual([{max_daily_loss_sol:0.001,buy_amount_sol:0.05}]);
 });
 it('still blocks seeds at their configured paper cap',async()=>{
  expect((await cycle('seed',-20000)).payload.positions).toHaveLength(0);
  expect((await cycle('seed',-20000,5)).payload.positions).toHaveLength(1);
 });
 it('keeps the Control live benchmark cap intact',async()=>{
  expect((await cycle('control',-259,10)).payload.positions).toHaveLength(0);
  expect((await cycle('control',-20,2)).payload.positions).toHaveLength(1);
 });
 it('continues processing exits even when paper entries are daily-blocked',async()=>{
  const pos:PaperPosition={id:'p',bot_id:'b',user_id:'u',mint:'m',symbol:'M',status:'open',amount_usd:100,tokens:100,entry_price_usd:2,peak_price_usd:2,stop_price_usd:1.5,liquidity_usd:100000,fee_usd:0,slippage_usd:0,price_impact_pct:0,entry_tag:'test',exit_reason:'stop_loss',exit_pending_at:new Date(Date.now()-60000).toISOString(),created_at:new Date(Date.now()-3600000).toISOString(),opened_at:new Date(Date.now()-3600000).toISOString(),closed_at:null};
  const {payload}=await cycle('seed',-20000,2,0.25,[pos]);
  expect(payload.positions.find(p=>p.id==='p')?.status).toBe('closed');
  expect(payload.positions.some(p=>p.status==='pending')).toBe(false);
 });
});

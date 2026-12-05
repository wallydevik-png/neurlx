import {describe,it,expect,vi} from 'vitest';
import {runPaperUser} from './engine.server';
import {BOT_DEFAULTS} from './model';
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
 return {db:db as never,rpc,get commits(){return commits;}};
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

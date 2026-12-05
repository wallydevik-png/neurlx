import {describe,it,expect} from 'vitest';
import {BOT_DEFAULTS,ARENA_DEFAULTS,entrySafe,clampParams,type Bot,type Account,type Observation,type PaperTrade} from './model';
import {modeledFill,positionBudget} from './fills';
import {advanceBot} from './cycle';
import {measure,rankBots} from './metrics';
import {evolutionPlan,mutateParams,championEligible} from './evolution';
import {promotionPatch} from './promotion';
const bot:Bot={id:'b',user_id:'u',name:'Balanced',params:BOT_DEFAULTS,role:'seed',generation:0,parent_ids:[],status:'active',created_at:new Date(0).toISOString(),retired_at:null};
const account:Account={bot_id:'b',starting_balance_usd:1000000,cash_usd:1000000,equity_usd:1000000,peak_equity_usd:1000000,updated_at:new Date(0).toISOString()};
const c:Observation={mint:'m',symbol:'M',price:1,liquidity:100000,score:90,verdict:'snipe',buySellRatio:1,fdv:1000000,reasons:['momentum'],rugPassed:true};
let n=0;const id=()=>`id-${++n}`;
const trade=(pnl:number,i:number):PaperTrade=>({id:`t${i}`,position_id:`p${i}`,user_id:'u',bot_id:'b',mint:'m',symbol:'M',amount_usd:100,proceeds_usd:100+pnl,pnl_usd:pnl,fee_usd:1,slippage_usd:1,price_impact_pct:1,entry_tag:'tag',exit_reason:'take_profit',opened_at:new Date(i*1000).toISOString(),closed_at:new Date(i*1000+60000).toISOString()});
describe('paper fills and isolation',()=>{
 it('defaults to 8 bots and one million dollars',()=>{expect(ARENA_DEFAULTS.max_bots).toBe(8);expect(ARENA_DEFAULTS.starting_balance_usd).toBe(1000000);});
 it('liquidity 1% cap binds before 5% of $1M equity',()=>expect(positionBudget(1000000,1000000,50000,5,1)).toBe(500));
 it('models adverse price impact and fees on both sides',()=>{
  const buy=modeledFill('buy',1000,1,100000,100),sell=modeledFill('sell',1000,1,100000,100);
  expect(buy?.fillPrice).toBeGreaterThan(1);expect(sell?.fillPrice).toBeLessThan(1);expect(buy?.fee).toBeCloseTo(.0105);
 });
 it('skips >3% impact and unavailable liquidity or SOL fee conversion',()=>{
  expect(modeledFill('buy',2000,1,100000,100)).toBeNull();expect(modeledFill('sell',10,1,0,100)).toBeNull();expect(modeledFill('buy',10,1,100000,0)).toBeNull();
 });
 it.each([{liquidity:14999},{buySellRatio:.59},{fdv:20000000},{rugPassed:false},{verdict:'avoid'}])('cannot relax immutable entry floor %j',change=>expect(entrySafe({...c,...change})).toBe(false));
 it('does not fill on signal cycle and fills at next observed price',()=>{
  const first=advanceBot(bot,account,[],[c],{m:{price:1,liquidity:100000}},100,0,1000,id);
  expect(first.positions[0].status).toBe('pending');expect(first.account.cash_usd).toBe(1000000);
  const next=advanceBot(bot,first.account,first.positions,[{...c,price:2}],{m:{price:2,liquidity:100000}},100,0,2000,id);
  expect(next.positions[0].status).toBe('open');expect(next.positions[0].entry_price_usd).toBeGreaterThan(2);
 });
 it('requires a subsequent cycle to fill an exit and subtracts both fees',()=>{
  const first=advanceBot(bot,account,[],[c],{m:{price:1,liquidity:100000}},100,0,1000,id);
  const open=advanceBot(bot,first.account,first.positions,[c],{m:{price:1,liquidity:100000}},100,0,2000,id);
  const signal=advanceBot(bot,open.account,open.positions,[],{m:{price:1.65,liquidity:100000}},100,0,3000,id);
  expect(signal.trades).toHaveLength(0);expect(signal.positions[0].exit_reason).toBe('take_profit');
  const closed=advanceBot(bot,signal.account,signal.positions,[],{m:{price:1.6,liquidity:120000}},100,0,4000,id);
  expect(closed.trades).toHaveLength(1);expect(closed.trades[0].fee_usd).toBeCloseTo(.021);
  expect(closed.account.cash_usd-account.cash_usd).toBeCloseTo(closed.trades[0].pnl_usd);
 });
 it('missing prices do not fabricate exits or fills',()=>{
  const first=advanceBot(bot,account,[],[c],{},100,0,1000,id);
  const next=advanceBot(bot,first.account,first.positions,[c],{},100,0,2000,id);
  expect(next.positions[0].status).toBe('pending');expect(next.account.cash_usd).toBe(1000000);
 });
 it('pending orders cannot overspend cash',()=>{
  const result=advanceBot({...bot,params:{...bot.params,max_open_positions:12}}, {...account,cash_usd:1500},[],Array.from({length:12},(_,i)=>({...c,mint:`m${i}`})),{},100,0,1000,id);
  expect(result.positions.reduce((s,p)=>s+p.amount_usd,0)).toBeLessThanOrEqual(1500);
 });
 it('duplicate observations cannot queue the same mint twice',()=>{
  const result=advanceBot(bot,account,[],[c,c],{},100,0,1000,id);
  expect(result.positions).toHaveLength(1);
 });
 it('control baseline uses live SOL buy size with paper liquidity caps',()=>{
  const result=advanceBot({...bot,role:'control',params:{...BOT_DEFAULTS,control_buy_amount_sol:.05}},account,[],[c],{},100,0,1000,id);
  expect(result.positions[0].amount_usd).toBe(5);
 });
});
describe('metrics and evolution',()=>{
 it('requires 30 closed trades to rank',()=>{
  const m=measure(Array.from({length:29},(_,i)=>trade(10,i)),[],0,100000);expect(m.provisional).toBe(true);expect(rankBots([bot],{b:m})).toEqual([]);
  expect(measure(Array.from({length:30},(_,i)=>trade(10,i)),[],0,100000).provisional).toBe(false);
 });
 it('calculates net expectancy profit factor and observed drawdown',()=>{
  const m=measure([trade(10,0),trade(-5,1)],[{equity_usd:100,created_at:new Date(0).toISOString()},{equity_usd:90,created_at:new Date(1).toISOString()}],0,100000);
  expect(m.netPnl).toBe(5);expect(m.expectancy).toBe(2.5);expect(m.winRate).toBe(50);expect(m.profitFactor).toBe(2);expect(m.maxDrawdownPct).toBe(10);expect(m.timeInMarketPct).toBeLessThanOrEqual(100);
 });
 it('includes open positions in time-in-market without double counting',()=>{
  expect(measure([],[],0,100000,[{openedAt:10000,closedAt:100000},{openedAt:20000,closedAt:100000}]).timeInMarketPct).toBe(90);
 });
 it('clamps all mutations and preserves parameters of parents',()=>{
  const before={...BOT_DEFAULTS};const child=mutateParams(before,null,()=>.99);
  expect(before).toEqual(BOT_DEFAULTS);expect(child.max_position_pct_of_liquidity).toBeLessThanOrEqual(1);expect(child.stop_loss_pct).toBeLessThanOrEqual(25);expect(child.min_score).toBeGreaterThanOrEqual(70);
  expect(clampParams({...BOT_DEFAULTS,position_pct_of_equity:100}).position_pct_of_equity).toBe(5);
 });
 it('never retires control and evolves at most once per 24 hours',()=>{
  const bots=['a','b','c','d'].map((v,i)=>({...bot,id:v,role:i===3?'control' as const:'seed' as const}));
  const m=measure(Array.from({length:30},(_,i)=>trade(10,i)),[],0,100000);const metrics=Object.fromEntries(bots.map(b=>[b.id,{...m,netPnl:b.id==='d'?-100:100}]));
  expect(evolutionPlan(bots,['a','b','c','d'],metrics,null,100000,24).retire).toEqual([]);
  expect(evolutionPlan(bots,['a','b','c','d'],metrics,0,24*3600000-1,24).parents).toEqual([]);
 });
 it('champion needs two rankings, 100 trades, positive expectancy and control victory',()=>{
  const m=measure(Array.from({length:30},(_,i)=>trade(10,i)),[],0,100000);const ranks=['a','b','c','d'];const control={...m,score:m.score/2};
  expect(championEligible('a',ranks,ranks,m,m,100,control)).toBe(true);
  expect(championEligible('a',ranks,ranks,m,m,99,control)).toBe(false);
  expect(championEligible('a',ranks,[],m,m,100,control)).toBe(false);
  expect(championEligible('a',ranks,ranks,m,m,100,{...control,score:m.score+1})).toBe(false);
 });
 it('human promotion cannot relax risk or change buy size or kill switch',()=>{
  const patch=promotionPatch({...BOT_DEFAULTS,stop_loss_pct:25,min_score:70,max_open_positions:12},{stop_loss_pct:10,min_score:85,max_open_positions:2});
  expect(patch['stop_loss_pct']).toBe(10);expect(patch['min_score']).toBe(85);expect(patch['max_open_positions']).toBe(2);expect(patch).not.toHaveProperty('buy_amount_sol');expect(patch).not.toHaveProperty('kill_switch_active');
 });
});

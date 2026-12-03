import {describe,it,expect} from 'vitest';
import {EXIT_DEFAULTS,decideExit,reentryAllowed,solEntryAllowed} from './exitRules';
const params={...EXIT_DEFAULTS,enhanced_rules_enabled:true,take_profit_pct:60,stop_loss_pct:25,trailing_stop_pct:20};
const pos={entry:100,peak:100,openedAt:0};
describe('shared exit rules',()=>{
 it('time stop is strictly longer than 90 minutes and inside ±10%',()=>{
  expect(decideExit(pos,110,90*60000,params).reason).toBeNull();
  expect(decideExit(pos,110,90*60000+1,params).reason).toBe('time_stop');
  expect(decideExit(pos,90,90*60000+1,params).reason).toBe('time_stop');
  expect(decideExit(pos,110.01,90*60000+1,params).reason).toBeNull();
 });
 it('ratchets at 30% peak to entry plus 2% and never lowers an existing stop',()=>{
  expect(decideExit({...pos,peak:130},120,1,params).stop).toBe(102);
  expect(decideExit({...pos,peak:130,stop:105},120,1,params).stop).toBe(105);
  expect(decideExit({...pos,peak:130},102,1,params).reason).toBe('breakeven');
 });
 it('keeps original take profit stop loss and trailing rules',()=>{
  expect(decideExit(pos,160,1,params).reason).toBe('take_profit');
  expect(decideExit(pos,75,1,params).reason).toBe('stop_loss');
  expect(decideExit({...pos,peak:150},119,1,params).reason).toBe('trailing_stop');
 });
 it('new rules default off for live users',()=>expect(decideExit(pos,100,100*60000,{...params,enhanced_rules_enabled:false}).reason).toBeNull());
 it('reentry waits 180 minutes and expires on boundary',()=>{
  expect(reentryAllowed(0,'take_profit',180*60000-1,params)).toBe(false);
  expect(reentryAllowed(0,'take_profit',180*60000,params)).toBe(true);
 });
 it('stop loss reentry waits 720 minutes',()=>{
  expect(reentryAllowed(0,'stop_loss:-25%',720*60000-1,params)).toBe(false);
  expect(reentryAllowed(0,'stop_loss',720*60000,params)).toBe(true);
 });
 it('SOL gate blocks worse than -4%, allows boundary and missing data',()=>{
  expect(solEntryAllowed(-4.01,params)).toBe(false);expect(solEntryAllowed(-4,params)).toBe(true);expect(solEntryAllowed(null,params)).toBe(true);
 });
});

import { decideExit, reentryAllowed, solEntryAllowed } from '../memecoin/exitRules';
import { entrySafe, type Bot, type Account, type PaperPosition, type PaperTrade, type Observation } from './model';
import { modeledFill, positionBudget } from './fills';
export function advanceBot(bot:Bot, original:Account, originalPositions:PaperPosition[], candidates:Observation[],
  market:Record<string,{price:number;liquidity:number}>, solUsd:number|null, solChange:number|null, now:number, id:()=>string, processExisting=true) {
  const account={...original}; const positions=originalPositions.map(p=>({...p})); const trades:PaperTrade[]=[];
  const stamp=new Date(now).toISOString(); const params=bot.params;
  const budgetFor=(cash:number,liquidity:number)=>Math.min(
    positionBudget(account.equity_usd,cash,liquidity,params.position_pct_of_equity,params.max_position_pct_of_liquidity),
    bot.role==='control' && params.control_buy_amount_sol!=null && solUsd!==null ? params.control_buy_amount_sol*solUsd : Infinity,
  );
  for (const pos of positions.filter(p=>processExisting && p.bot_id===bot.id && ['pending','open'].includes(p.status))) {
    const quote=market[pos.mint];
    if (pos.status==='pending') {
      const candidate=candidates.find(c=>c.mint===pos.mint);
      if (now-Date.parse(pos.created_at)>600000 || (candidate && (!entrySafe(candidate) || candidate.score<params.min_score))) {
        pos.status='cancelled'; pos.closed_at=stamp; pos.exit_reason='entry_expired_or_rejected'; continue;
      }
      if (now<=Date.parse(pos.created_at) || !quote || !candidate || !entrySafe(candidate) || solUsd===null || !solEntryAllowed(solChange,params)) continue;
      const budget=budgetFor(account.cash_usd,quote.liquidity);
      const size=Math.min(pos.amount_usd,budget);
      const fill=modeledFill('buy',size,quote.price,quote.liquidity,solUsd);
      if (!fill || size+fill.fee>account.cash_usd) {pos.status='cancelled';pos.closed_at=stamp;pos.exit_reason='fill_unavailable';continue;}
      account.cash_usd-=size+fill.fee; pos.status='open';pos.amount_usd=size;pos.opened_at=stamp;
      pos.tokens=size/fill.fillPrice;pos.entry_price_usd=fill.fillPrice;pos.peak_price_usd=fill.fillPrice;
      pos.stop_price_usd=fill.fillPrice*(1-params.stop_loss_pct/100);pos.fee_usd=fill.fee;pos.slippage_usd=fill.slippage;
      pos.price_impact_pct=fill.impactPct;pos.liquidity_usd=quote.liquidity;
      continue;
    }
    if (!quote || !(quote.price>0)) continue;
    const exit=decideExit({entry:pos.entry_price_usd,peak:pos.peak_price_usd,stop:pos.stop_price_usd,
      openedAt:Date.parse(pos.opened_at??pos.created_at)},quote.price,now,params);
    pos.peak_price_usd=exit.peak;pos.stop_price_usd=exit.stop;
    if (pos.exit_pending_at && now>Date.parse(pos.exit_pending_at) && solUsd!==null) {
      const notional=pos.tokens*quote.price;
      const fill=modeledFill('sell',notional,quote.price,quote.liquidity,solUsd);
      if (!fill) continue;
      const proceeds=pos.tokens*fill.fillPrice-fill.fee;
      account.cash_usd+=proceeds;pos.status='closed';pos.closed_at=stamp;
      trades.push({id:id(),position_id:pos.id,user_id:bot.user_id,bot_id:bot.id,mint:pos.mint,symbol:pos.symbol,
        amount_usd:pos.amount_usd,proceeds_usd:proceeds,pnl_usd:proceeds-pos.amount_usd-pos.fee_usd,
        fee_usd:pos.fee_usd+fill.fee,slippage_usd:pos.slippage_usd+fill.slippage,
        price_impact_pct:fill.impactPct,entry_tag:pos.entry_tag,exit_reason:pos.exit_reason??'exit',
        opened_at:pos.opened_at??pos.created_at,closed_at:stamp});
    } else if (exit.reason && !pos.exit_pending_at) { pos.exit_pending_at=stamp;pos.exit_reason=exit.reason; }
  }
  // Every pending order consumes a slot and earmarks cash without fabricating a fill.
  const active=positions.filter(p=>p.bot_id===bot.id && ['open','pending'].includes(p.status));
  let slots=params.max_open_positions-active.length;
  let earmarked=active.filter(p=>p.status==='pending').reduce((a,p)=>a+p.amount_usd,0);
  if (solEntryAllowed(solChange,params) && solUsd!==null) for (const c of candidates) {
    if(slots<=0)break;
    if(!entrySafe(c) || c.score<params.min_score || active.some(p=>p.mint===c.mint))continue;
    const latest=positions.filter(p=>p.bot_id===bot.id && p.mint===c.mint && p.status==='closed')
      .sort((a,b)=>Date.parse(b.closed_at??'')-Date.parse(a.closed_at??''))[0];
    if(latest && !reentryAllowed(Date.parse(latest.closed_at??''),latest.exit_reason??'',now,params))continue;
    const size=budgetFor(account.cash_usd-earmarked,c.liquidity);
    if(!(size>1) || !modeledFill('buy',size,c.price,c.liquidity,solUsd))continue;
    const pending:PaperPosition={id:id(),bot_id:bot.id,user_id:bot.user_id,mint:c.mint,symbol:c.symbol,status:'pending',amount_usd:size,
      tokens:0,entry_price_usd:0,peak_price_usd:0,stop_price_usd:0,liquidity_usd:c.liquidity,
      fee_usd:0,slippage_usd:0,price_impact_pct:0,entry_tag:`score ${Math.floor(c.score/10)*10} | ${c.reasons.slice(0,3).join('; ')}`,
      exit_reason:null,exit_pending_at:null,created_at:stamp,opened_at:null,closed_at:null};
    positions.push(pending);active.push(pending);
    earmarked+=size;slots--;
  }
  account.equity_usd=account.cash_usd+positions.filter(p=>p.bot_id===bot.id && p.status==='open')
    .reduce((a,p)=>a+p.tokens*(market[p.mint]?.price??p.entry_price_usd),0);
  account.peak_equity_usd=Math.max(account.peak_equity_usd,account.equity_usd);account.updated_at=stamp;
  return {account,positions,trades};
}
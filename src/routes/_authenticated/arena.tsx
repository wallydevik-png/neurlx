import { createFileRoute } from '@tanstack/react-router';
import { useServerFn } from '@tanstack/react-start';
import { useSuspenseQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { toast } from 'sonner';
import { Trophy, Pause, Play, RefreshCw, RotateCcw, ShieldCheck } from 'lucide-react';
import { AppShell, PageHeader, Metric } from '@/components/AppShell';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { arenaQuery, saveArena, resetArena, promoteArenaChampion, runArenaNow } from '@/lib/arena.functions';
import { promotionPatch } from '@/lib/arena/promotion';
import type { BotParams } from '@/lib/arena/model';
import { PAPER_DAILY_LOSS_PCT } from '@/lib/arena/risk';
export const Route=createFileRoute('/_authenticated/arena')({
  loader:({context})=>context.queryClient.ensureQueryData(arenaQuery),
  head:()=>({meta:[{title:'Paper Arena — NeurlX'},{name:'description',content:'Compare evolving paper trading bots against a live-settings control with liquidity-aware simulated fills.'},
    {property:'og:title',content:'Paper Arena — NeurlX'},{property:'og:description',content:'Paper bot performance, transparent evolution and human-reviewed champions.'},
    {property:'og:type',content:'website'},{name:'twitter:card',content:'summary'},{name:'robots',content:'noindex'}]}),component:Arena,
});
const money=(v:number)=>v.toLocaleString('en-US',{style:'currency',currency:'USD',maximumFractionDigits:2});
function Curve({values}:{values:number[]}) {
  if(values.length<2)return <span className="text-xs text-muted-foreground">Awaiting snapshots</span>;
  const lo=Math.min(...values),hi=Math.max(...values),range=Math.max(1,hi-lo);
  const points=values.map((v,i)=>`${i/(values.length-1)*140},${32-(v-lo)/range*28}`).join(' ');
  return <svg viewBox="0 0 140 36" className="h-9 w-36 text-primary" role="img" aria-label="Paper equity curve"><polyline points={points} fill="none" stroke="currentColor" strokeWidth="1.5" /></svg>;
}
function Arena(){
  const {data}=useSuspenseQuery(arenaQuery);const qc=useQueryClient();
  const save=useServerFn(saveArena),reset=useServerFn(resetArena),promote=useServerFn(promoteArenaChampion),run=useServerFn(runArenaNow);
  const [selected,setSelected]=useState<string|null>(null),[dialog,setDialog]=useState<'reset'|'promote'|null>(null),[busy,setBusy]=useState(false);
  const [settings,setSettings]=useState({starting_balance_usd:Number(data.settings?.starting_balance_usd??1000000),max_bots:data.settings?.max_bots??8,
    assessment_interval_hours:Number(data.settings?.assessment_interval_hours??6),evolution_min_hours:Number(data.settings?.evolution_min_hours??24),
    paper_daily_loss_pct:Number(data.settings?.paper_daily_loss_pct??PAPER_DAILY_LOSS_PCT)});
  const refresh=()=>qc.invalidateQueries({queryKey:['paper-arena']});
  async function action(work:()=>Promise<unknown>,message:string){try{setBusy(true);await work();toast.success(message);await refresh();}catch(e){toast.error(e instanceof Error?e.message:'Arena action failed');}finally{setBusy(false);}}
  const active=data.bots.filter(b=>b.status==='active');const metrics=data.assessment?.metrics??{};
  const ranking=data.assessment?.ranking??[];
  const sorted=[...active].sort((a,b)=>(ranking.indexOf(a.id)<0?999:ranking.indexOf(a.id))-(ranking.indexOf(b.id)<0?999:ranking.indexOf(b.id)));
  const bot=data.bots.find(b=>b.id===(selected??active[0]?.id));
  const champion=data.champions.find(c=>(data.assessment?.champion_ids??[]).includes(c.bot_id)&&active.some(b=>b.id===c.bot_id));
  const patch=champion?promotionPatch(champion.params as unknown as BotParams,(data.live??{}) as Record<string,unknown>):null;
  const total=active.reduce((s,b)=>s+Number(data.accounts.find(a=>a.bot_id===b.id)?.equity_usd??0),0);
  return <AppShell>
    <div className="flex justify-between gap-4 flex-wrap"><PageHeader title="Paper Arena" subtitle="Solana · Live market · Paper capital" />
      <div className="flex items-center gap-2"><span className="text-xs text-muted-foreground">{data.settings?.arena_enabled?'Running':'Paused'}</span>
        <Switch aria-label="Arena running" disabled={busy} checked={!!data.settings?.arena_enabled} onCheckedChange={v=>void action(()=>save({data:{arena_enabled:v}}),v?'Arena started':'Arena paused')} />
        <Button variant="outline" size="icon" title="Run paper cycle" aria-label="Run paper cycle" disabled={busy} onClick={()=>void action(()=>run(),'Paper cycle completed')}><RefreshCw className={busy?'animate-spin':''} /></Button>
      </div></div>
    <div className="my-5 border-y border-warning/40 bg-warning/10 px-4 py-3 text-sm text-warning">Paper results are optimistic. Real fills face more slippage, MEV, and failed transactions.</div>
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <Metric label="Active bots" value={String(active.length)} sub="1 fixed control baseline" />
      <Metric label="Combined paper equity" value={money(total)} sub="Not real funds" />
      <Metric label="Closed paper trades" value={String(Object.values(metrics).reduce((s,m)=>s+m.count,0))} sub="Rolling 24-hour assessment" />
      <Metric label="Champion" value={champion?data.bots.find(b=>b.id===champion.bot_id)?.name??'Qualified':'Not yet qualified'} sub="Two assessments · 100+ trades" />
    </div>
    <section className="mt-8"><div className="flex items-center justify-between gap-3"><h2 className="font-semibold flex gap-2 items-center"><Trophy className="size-4 text-primary" /> Leaderboard</h2><span className="text-xs text-muted-foreground">Last cycle: {data.settings?.last_cycle_at?new Date(data.settings.last_cycle_at).toLocaleString():'Awaiting first cycle'}</span></div>
      <div className="overflow-x-auto mt-4"><table className="w-full text-sm"><thead className="text-xs text-muted-foreground border-b border-border"><tr>{['Bot','Equity','Net P&L','Trades','Win rate','Drawdown','Curve'].map(h=><th key={h} className="py-3 px-3 text-left whitespace-nowrap">{h}</th>)}</tr></thead>
        <tbody>{sorted.map(b=>{const a=data.accounts.find(a=>a.bot_id===b.id),m=metrics[b.id];return <tr key={b.id} className="border-b border-border hover:bg-muted/30">
          <td className="p-3"><Button variant="ghost" className="h-auto p-0 text-left" onClick={()=>setSelected(b.id)}>{b.name}</Button><div className="text-xs text-muted-foreground mt-1">{b.role} · gen {b.generation} · {m&&!m.provisional?'Ranked':'Provisional'}</div></td>
          <td className="p-3 font-mono whitespace-nowrap">{money(Number(a?.equity_usd??0))}</td><td className={`p-3 font-mono ${(m?.netPnl??0)<0?'text-destructive':'text-success'}`}>{money(m?.netPnl??0)}</td>
          <td className="p-3">{m?.count??0}</td><td className="p-3">{(m?.winRate??0).toFixed(1)}%</td><td className="p-3">{(m?.maxDrawdownPct??0).toFixed(2)}%</td>
          <td className="p-3"><Curve values={data.snapshots.filter(s=>s.bot_id===b.id).reverse().map(s=>Number(s.equity_usd))} /></td></tr>;})}</tbody></table></div>
    </section>
    <div className="grid lg:grid-cols-[1.4fr_1fr] gap-8 mt-8">
      <section><h2 className="font-semibold">{bot?.name??'Bot detail'}</h2>{bot&&<>
        <dl className="grid grid-cols-2 sm:grid-cols-3 gap-3 py-4 text-xs">{Object.entries(bot.params).map(([k,v])=><div key={k}><dt className="text-muted-foreground break-words">{k.replaceAll('_',' ')}</dt><dd className="font-mono mt-1">{String(v)}</dd></div>)}</dl>
        <p className="text-xs text-muted-foreground break-all">Parents: {bot.parent_ids.length?bot.parent_ids.map(id=>data.bots.find(b=>b.id===id)?.name??id).join(', '):'Seed bot'}</p>
        {metrics[bot.id]&&<div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mt-4 text-xs">{Object.entries(metrics[bot.id]).map(([key,value])=><div key={key}><span className="text-muted-foreground">{key.replaceAll(/([A-Z])/g,' $1')}</span><p className="font-mono">{typeof value==='number'?value.toFixed(2):String(value??'—')}</p></div>)}</div>}
        <h3 className="text-sm font-medium mt-5">Open / queued positions</h3>{data.positions.filter(p=>p.bot_id===bot.id).map(p=><div key={p.id} className="flex justify-between gap-3 border-b border-border py-3 text-sm"><span>{p.symbol} <span className="text-muted-foreground">{p.status}</span></span><span className="font-mono">{money(Number(p.amount_usd))}</span></div>)}
        {!data.positions.some(p=>p.bot_id===bot.id)&&<p className="text-sm text-muted-foreground mt-2">No open positions.</p>}
        <h3 className="text-sm font-medium mt-5">Recent trades</h3>{data.trades.filter(t=>t.bot_id===bot.id).slice(0,20).map(t=><div key={t.id} className="border-b border-border py-3 text-xs"><div className="flex justify-between"><span>{t.symbol} · {t.exit_reason}</span><span className={t.pnl_usd<0?'text-destructive':'text-success'}>{money(t.pnl_usd)}</span></div><p className="text-muted-foreground mt-1">Fees {money(t.fee_usd)} · modeled slippage {money(t.slippage_usd)} · impact {Number(t.price_impact_pct).toFixed(2)}%</p></div>)}
        {!data.trades.some(t=>t.bot_id===bot.id)&&<p className="text-sm text-muted-foreground mt-2">No closed trades.</p>}
      </>}</section>
      <section className="space-y-6"><div><h2 className="font-semibold">Latest assessment</h2><p className="text-sm text-muted-foreground mt-3 leading-relaxed">{data.assessment?.comparison??'The first assessment will appear after a paper cycle.'}</p></div>
        <div><h2 className="font-semibold flex items-center gap-2"><ShieldCheck className="size-4 text-primary" /> Champion review</h2>{champion&&patch?<><dl className="mt-3 text-xs space-y-2">{Object.entries(patch).map(([k,v])=><div key={k} className="flex justify-between gap-2"><dt>{k.replaceAll('_',' ')}</dt><dd>{String((data.live as unknown as Record<string,unknown>)?.[k]??'—')} → {String(v)}</dd></div>)}</dl><Button className="mt-4" disabled={busy} onClick={()=>setDialog('promote')}>Apply to live settings</Button></>:<p className="text-sm text-muted-foreground mt-3">No qualified champion. Live settings remain unchanged.</p>}</div>
        <div><h2 className="font-semibold">Arena settings</h2><div className="grid grid-cols-2 gap-3 mt-3">{Object.entries(settings).map(([key,value])=><label key={key} className="text-xs text-muted-foreground">{key==='paper_daily_loss_pct'?'Paper daily loss cap (%)':key.replaceAll('_',' ')}<Input type="number" aria-label={key==='paper_daily_loss_pct'?'Paper daily loss cap (%)':key.replaceAll('_',' ')} {...(key==='paper_daily_loss_pct'?{min:0.1,max:10,step:0.1}:{})} value={value} onChange={e=>setSettings(s=>({...s,[key]:Number(e.target.value)}))} className="mt-1 text-foreground" /></label>)}</div>
          <p className="text-xs text-muted-foreground mt-2">Paper cap: {settings.paper_daily_loss_pct}% of each seed/evolved bot’s equity over 24 hours. Control retains live limits; real-money limits are unchanged.</p>
          <p className="text-xs text-muted-foreground mt-2">Balance and bot-count changes apply on reset.</p><div className="flex gap-2 flex-wrap mt-3"><Button variant="outline" disabled={busy} onClick={()=>void action(()=>save({data:settings}),'Arena settings saved')}>Save settings</Button><Button variant="outline" disabled={busy} onClick={()=>setDialog('reset')}><RotateCcw className="size-4" /> Reset arena</Button></div></div>
      </section>
    </div>
    <section className="mt-8 border-t border-border pt-6"><h2 className="font-semibold">Evolution log & hall of fame</h2>{data.champions.map(c=><p key={c.bot_id} className="text-sm text-primary mt-3">Champion: {data.bots.find(b=>b.id===c.bot_id)?.name??c.bot_id} · {new Date(c.created_at).toLocaleString()}</p>)}
      {data.events.map(e=><details key={e.id} className="border-b border-border py-3 text-sm"><summary className="cursor-pointer">{e.kind.replaceAll('_',' ')} · {new Date(e.created_at).toLocaleString()}</summary><pre className="mt-2 text-xs whitespace-pre-wrap break-all text-muted-foreground">{JSON.stringify(e.details,null,2)}</pre></details>)}{!data.events.length&&<p className="text-sm text-muted-foreground mt-3">No evolution events yet.</p>}</section>
    <Dialog open={dialog!==null} onOpenChange={v=>{if(!v)setDialog(null);}}><DialogContent><DialogHeader><DialogTitle>{dialog==='reset'?'Reset paper arena?':'Apply champion to live settings?'}</DialogTitle><DialogDescription>{dialog==='reset'?'Current paper bots will retire and paper positions will be cancelled. Historical results stay available. Real funds are unaffected.':'This changes your live entry and exit settings, subject to safety limits. It does not enable live trading or change your vault funding.'}</DialogDescription></DialogHeader><DialogFooter><Button variant="outline" onClick={()=>setDialog(null)}>Cancel</Button><Button disabled={busy} onClick={()=>void action(async()=>{if(dialog==='reset')await reset({data:{confirmed:true}});else if(champion)await promote({data:{botId:champion.bot_id,confirmed:true}});setDialog(null);},dialog==='reset'?'Paper arena reset':'Live settings updated')}>Confirm</Button></DialogFooter></DialogContent></Dialog>
  </AppShell>;
}
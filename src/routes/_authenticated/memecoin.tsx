import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { AppShell, PageHeader, Metric } from "@/components/AppShell";
import {
  getMemecoinDesk, updateMemecoinSettings,
  scanMemecoinsNow, snipeSignal, exitMemecoinPosition, runMemecoinCycleNow,
} from "@/lib/memecoin.functions";
import { Rocket, Wallet, ShieldAlert, RefreshCw, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EXIT_DEFAULTS } from '@/lib/memecoin/exitRules';

export const Route = createFileRoute("/_authenticated/memecoin")({
  head: () => ({
    meta: [
      { title: "Memecoin Sniper — NeurlX" },
      { name: "description", content: "Autonomous Solana memecoin sniping with liquidity, momentum and rug-risk screening." },
      { property: "og:title", content: "Memecoin Sniper — NeurlX" },
      { property: "og:description", content: "Screen Solana memecoins with on-chain rug checks and guarded vault execution." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: MemecoinDesk,
});

function MemecoinDesk() {
  const deskFn = useServerFn(getMemecoinDesk);
  const saveFn = useServerFn(updateMemecoinSettings);
  const scanFn = useServerFn(scanMemecoinsNow);
  const snipeFn = useServerFn(snipeSignal);
  const exitFn = useServerFn(exitMemecoinPosition);
  const cycleFn = useServerFn(runMemecoinCycleNow);
  const qc = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ["memecoin-desk"],
    queryFn: () => deskFn(),
    refetchInterval: 30_000,
  });

  const [form, setForm] = useState({
    ...EXIT_DEFAULTS,
    enabled: false, autotrade: false, buy_amount_sol: 0.05, max_open_positions: 3,
    take_profit_pct: 60, stop_loss_pct: 25, trailing_stop_pct: 20,
    min_liquidity_usd: 25000, min_score: 70, slippage_bps: 300, max_daily_loss_sol: 0.25,
    rugcheck_enabled: true, rugcheck_top1_max_pct: 20, rugcheck_top10_max_pct: 50,
    rugcheck_roundtrip_loss_max_pct: 25, submission_mode: "standard" as "standard" | "private",
    private_max_tip_lamports: 0, consecutive_loss_limit: 3, cooldown_minutes: 120,
  });
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => { if (data?.settings) setForm(f => ({ ...f, ...data.settings })); }, [data?.settings]);

  const refresh = () => qc.invalidateQueries({ queryKey: ["memecoin-desk"] });
  const fail = (e: unknown) => toast.error(e instanceof Error ? e.message : "Something went wrong");

  // Toggles persist immediately. Previously they only changed local state, so
  // "Run cycle now" still asked the server — which had the OLD value — and the
  // cycle answered "skipped: disabled" even though the switch looked on.
  async function toggle(key: "enabled" | "autotrade", value: boolean) {
    const next = { ...form, [key]: value };
    setForm(next);
    try {
      setBusy(key);
      await saveFn({ data: next });
      toast.success(`${key === "enabled" ? "Sniper" : "Auto-execute"} ${value ? "enabled" : "disabled"}`);
      refresh();
    } catch (e) {
      setForm(form); // roll back so the switch never lies about server state
      fail(e);
    } finally { setBusy(null); }
  }

  async function save() {
    try { setBusy("save"); await saveFn({ data: form }); toast.success("Sniper settings saved"); refresh(); }
    catch (e) { fail(e); } finally { setBusy(null); }
  }

  async function scan() {
    try { setBusy("scan"); const r = await scanFn(); const s = r.scan; toast.success(`Scanned ${r.scanned} tokens — looked at ${s?.universe ?? "?"} mints, ${s?.verdicts.snipe ?? 0} snipeable`); refresh(); }
    catch (e) { fail(e); } finally { setBusy(null); }
  }

  async function runCycle() {
    try {
      setBusy("cycle");
      const r = await cycleFn();
      const scanTxt = r.scan
        ? ` · looked at ${r.scan.universe} tokens, ${r.scan.verdicts.snipe} snipeable`
        : "";
      toast.success(r.skipped ? `Cycle skipped: ${r.skipped}${scanTxt}` : `Entries ${r.entries.length} · exits ${r.exits.length}${scanTxt}`);
      if (r.notes?.length) {
        const top = r.notes.slice(0, 4).join(" · ");
        toast.warning(`${r.notes.length} gate(s) blocked: ${top}${r.notes.length > 4 ? " …" : ""}`);
      }
      refresh();
    } catch (e) { fail(e); } finally { setBusy(null); }
  }

  const signals = data?.signals ?? [];
  const rugChecks = new Map(signals.map(signal => [
    signal.id,
    signal.rug_check as unknown as { passed: boolean; failures?: string[] } | null,
  ]));
  const canTrade = Boolean(data?.vault?.address && !data.vault.error);

  return (
    <AppShell>
      <PageHeader
        title="Memecoin Sniper"
        subtitle="Solana memecoin intelligence and execution. Every candidate is screened for liquidity depth, buy pressure, momentum shape and rug geometry before a lamport is spent."
      />

      {isLoading && <div className="panel p-6 text-sm text-muted-foreground">Loading the desk…</div>}

      <div className="grid gap-4 md:grid-cols-4 mt-4">
        <Metric label="Trading Vault" value={data?.vault?.availableSol != null ? `${data.vault.availableSol.toFixed(3)} SOL` : "—"} sub={data?.vault?.address ? `${data.vault.address.slice(0, 4)}…${data.vault.address.slice(-4)} available` : "not created"} />
        <Metric label="Open snipes" value={String(data?.open?.length ?? 0)} sub={`max ${form.max_open_positions}`} />
        <Metric label="Realised P&L" value={`${(data?.stats.realisedSol ?? 0) >= 0 ? "+" : ""}${(data?.stats.realisedSol ?? 0).toFixed(3)} SOL`} tone={(data?.stats.realisedSol ?? 0) >= 0 ? "pos" : "neg"} />
        <Metric label="Win rate" value={`${data?.stats.winRate ?? 0}%`} sub={`${data?.stats.trades ?? 0} closed`} />
      </div>

      <section className="panel p-6 mt-4">
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div>
            <h2 className="font-semibold flex items-center gap-2"><Wallet className="w-4 h-4" /> NeurlX Trading Vault</h2>
            <p className="mt-1 text-sm text-muted-foreground max-w-xl">
              The engine trades only from your available vault balance. Deposit SOL/USDC to your dedicated vault address;
              a linked wallet is only a withdrawal destination and identity marker, never a funding requirement.
            </p>
          </div>
          <Button asChild><Link to="/vault">Manage vault</Link></Button>
        </div>
        {data?.vault?.error && (
          <p className="mt-4 text-xs text-destructive flex items-center gap-2">
            <ShieldAlert className="w-4 h-4" /> Balance unavailable: {data.vault.error}
          </p>
        )}
        {data?.vault?.address && (
          <div className="mt-5 border-t border-border pt-4">
            <div className="flex items-baseline justify-between gap-3">
              <h3 className="text-sm font-medium">Available vault balance</h3>
              <span className="font-mono text-sm">{data.vault.availableSol.toFixed(4)} SOL</span>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">{data.vault.reservedSol.toFixed(4)} SOL reserved · {data.vault.sol.toFixed(4)} SOL total on-chain</p>
            {data.vault.holdings?.length ? (
              <ul className="mt-3 space-y-2">
                {data.vault.holdings.map(h => (
                  <li key={h.mint} className="flex items-center justify-between gap-3 text-sm">
                    <span className="font-medium">{h.symbol ?? `${h.mint.slice(0, 4)}…${h.mint.slice(-4)}`}</span>
                    <span className="font-mono text-muted-foreground">{h.uiAmount.toLocaleString(undefined, { maximumFractionDigits: 4 })}</span>
                  </li>
                ))}
              </ul>
            ) : <p className="mt-2 text-xs text-muted-foreground">No memecoin token balances in this vault yet.</p>}
          </div>
        )}
        {!canTrade && (
          <p className="mt-4 text-xs text-warning flex items-center gap-2">
            <ShieldAlert className="w-4 h-4" /> Open the Vault page to create your dedicated deposit address. Scanning remains available.
          </p>
        )}
      </section>

      <section className="panel p-6 mt-4">
        <h2 className="font-semibold">Sniper controls</h2>
        <div className="mt-3"><Button variant="outline" asChild><Link to="/arena">Paper Arena</Link></Button></div>
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          <Toggle label="Enhanced entry / exit safeguards" desc="Time stop, break-even ratchet, token cooldown and SOL market gate."
            value={form.enhanced_rules_enabled} onChange={v => setForm(f => ({ ...f, enhanced_rules_enabled: v }))} />
          {(['time_stop_minutes','time_stop_flat_pct','breakeven_trigger_pct','breakeven_buffer_pct','reentry_cooldown_minutes','stop_loss_reentry_cooldown_minutes','sol_gate_pct'] as const).map(key => (
            <Num key={key} label={key.replaceAll('_', ' ')} value={form[key]} onChange={v => setForm(f => ({ ...f, [key]: v }))} />
          ))}
          <Toggle label="Sniper enabled" desc="Scans the Solana memecoin market and manages open snipes."
            value={form.enabled} onChange={v => void toggle("enabled", v)} />
          <Toggle label="Auto-execute (real SOL)" desc="Buys qualifying tokens without asking."
            value={form.autotrade} onChange={v => void toggle("autotrade", v)} />
          <Num label="Buy size (SOL)" step={0.01} value={form.buy_amount_sol} onChange={v => setForm(f => ({ ...f, buy_amount_sol: v }))} />
          <Num label="Max open snipes" value={form.max_open_positions} onChange={v => setForm(f => ({ ...f, max_open_positions: v }))} />
          <Num label="Take profit (%)" value={form.take_profit_pct} onChange={v => setForm(f => ({ ...f, take_profit_pct: v }))} />
          <Num label="Stop loss (%)" value={form.stop_loss_pct} onChange={v => setForm(f => ({ ...f, stop_loss_pct: v }))} />
          <Num label="Trailing stop (%)" value={form.trailing_stop_pct} onChange={v => setForm(f => ({ ...f, trailing_stop_pct: v }))} />
          <Num label="Min liquidity (USD)" step={1000} value={form.min_liquidity_usd} onChange={v => setForm(f => ({ ...f, min_liquidity_usd: v }))} />
          <Num label="Min AI score (0–100)" value={form.min_score} onChange={v => setForm(f => ({ ...f, min_score: v }))} />
          <Num label="Slippage (bps)" step={50} value={form.slippage_bps} onChange={v => setForm(f => ({ ...f, slippage_bps: v }))} />
          <Num label="Daily loss cap (SOL)" step={0.05} value={form.max_daily_loss_sol} onChange={v => setForm(f => ({ ...f, max_daily_loss_sol: v }))} />
          <Num label="Loss-streak limit" value={form.consecutive_loss_limit} onChange={v => setForm(f => ({ ...f, consecutive_loss_limit: v }))} />
          <Num label="Entry cooldown (minutes)" value={form.cooldown_minutes} onChange={v => setForm(f => ({ ...f, cooldown_minutes: v }))} />
          <Num label="Max top-1 holder (%)" value={form.rugcheck_top1_max_pct} onChange={v => setForm(f => ({ ...f, rugcheck_top1_max_pct: v }))} />
          <Num label="Max top-10 holders (%)" value={form.rugcheck_top10_max_pct} onChange={v => setForm(f => ({ ...f, rugcheck_top10_max_pct: v }))} />
          <Num label="Max round-trip loss (%)" value={form.rugcheck_roundtrip_loss_max_pct} onChange={v => setForm(f => ({ ...f, rugcheck_roundtrip_loss_max_pct: v }))} />
          <Num label="Private max tip (lamports)" value={form.private_max_tip_lamports} onChange={v => setForm(f => ({ ...f, private_max_tip_lamports: v }))} />
          <Toggle label="On-chain rug checks" desc="Verify authorities, Token-2022 extensions, holder concentration and a sell route before every buy."
            value={form.rugcheck_enabled} onChange={v => setForm(f => ({ ...f, rugcheck_enabled: v }))} />
          <div>
            <label className="text-xs font-mono uppercase text-muted-foreground">Submission route</label>
            <select value={form.submission_mode} onChange={e => setForm(f => ({ ...f, submission_mode: e.target.value as "standard" | "private" }))}
              className="mt-1 w-full rounded-md bg-input border border-border px-3 py-2 text-sm outline-none focus:border-primary">
              <option value="standard">Standard RPC (default)</option>
              <option value="private">Private, fallback to standard</option>
            </select>
            <p className="mt-1 text-xs text-muted-foreground">The exact guarded and signed transaction is sent unchanged. The tip cap is reserved with trade costs.</p>
          </div>
        </div>
        {data?.lossSafety?.cooldown_until && new Date(data.lossSafety.cooldown_until) > new Date() && (
          <p className="mt-4 text-sm text-warning">New entries paused after consecutive losses until {new Date(data.lossSafety.cooldown_until).toLocaleString()}. Exits and stops remain active.</p>
        )}
        <div className="mt-5 flex flex-wrap gap-2">
          <button onClick={save} disabled={busy === "save"}
            className="rounded-md bg-primary px-5 py-2 text-sm font-medium text-primary-foreground disabled:opacity-60">Save settings</button>
          <button onClick={scan} disabled={busy === "scan"}
            className="rounded-md border border-border px-4 py-2 text-sm inline-flex items-center gap-2 disabled:opacity-60">
            <RefreshCw className="w-4 h-4" /> Scan market
          </button>
          <button onClick={runCycle} disabled={busy === "cycle"}
            className="rounded-md border border-border px-4 py-2 text-sm inline-flex items-center gap-2 disabled:opacity-60">
            <Play className="w-4 h-4" /> Run cycle now
          </button>
        </div>
      </section>

      <section className="panel p-6 mt-4">
        <h2 className="font-semibold flex items-center gap-2"><Rocket className="w-4 h-4" /> Live candidates</h2>
        {!signals.length && <p className="mt-3 text-sm text-muted-foreground">No candidates yet — run a scan.</p>}
        <div className="mt-4 space-y-3">
          {signals.map(s => (
            <div key={s.id} className="rounded-lg border border-border p-4">
              <div className="flex items-start justify-between gap-3 flex-wrap">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-semibold">{s.symbol}</span>
                    <span className={`text-[10px] font-mono uppercase px-2 py-0.5 rounded ${
                      s.verdict === "snipe" ? "bg-primary/15 text-primary"
                        : s.verdict === "watch" ? "bg-muted text-muted-foreground" : "bg-destructive/10 text-destructive"
                    }`}>{s.verdict}</span>
                    <span className="text-xs text-muted-foreground">score {s.score}</span>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground truncate">{s.ai_thesis ?? s.name}</p>
                  <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px] font-mono text-muted-foreground">
                    <span>liq ${Math.round(Number(s.liquidity_usd ?? 0)).toLocaleString()}</span>
                    <span>fdv ${Math.round(Number(s.fdv_usd ?? 0)).toLocaleString()}</span>
                    <span>5m {Number(s.change_5m ?? 0).toFixed(1)}%</span>
                    <span>1h {Number(s.change_1h ?? 0).toFixed(1)}%</span>
                    <span>b/s {Number(s.buy_sell_ratio ?? 0).toFixed(2)}</span>
                  </div>
                </div>
                <button
                  disabled={!canTrade || busy === s.id}
                  onClick={async () => {
                    try { setBusy(s.id); await snipeFn({ data: { signalId: s.id } }); toast.success(`Sniped ${s.symbol}`); refresh(); }
                    catch (e) { fail(e); } finally { setBusy(null); }
                  }}
                  className="rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground disabled:opacity-50">
                  Snipe {form.buy_amount_sol} SOL
                </button>
              </div>
              {Array.isArray(s.risk_flags) && s.risk_flags.length > 0 && (
                <p className="mt-2 text-[11px] text-warning">{(s.risk_flags as string[]).join(" · ")}</p>
              )}
              {rugChecks.get(s.id) && (
                <p className={`mt-2 text-[11px] ${rugChecks.get(s.id)?.passed ? "text-success" : "text-destructive"}`}>
                  Rug check {rugChecks.get(s.id)?.passed ? "passed" : `failed: ${(rugChecks.get(s.id)?.failures ?? []).join(", ")}`}
                </p>
              )}
            </div>
          ))}
        </div>
      </section>

      <section className="panel p-6 mt-4">
        <h2 className="font-semibold">Open snipes</h2>
        {!data?.open?.length && <p className="mt-3 text-sm text-muted-foreground">Nothing open right now.</p>}
        <div className="mt-3 space-y-2">
          {(data?.open ?? []).map(p => (
            <div key={p.id} className="flex items-center justify-between gap-3 rounded-lg border border-border p-3">
              <div className="text-sm">
                <div className="font-mono font-semibold">{p.symbol}</div>
                <div className="text-xs text-muted-foreground font-mono">
                  {Number(p.amount_sol).toFixed(3)} SOL · entry ${Number(p.entry_price_usd ?? 0).toPrecision(4)}
                </div>
              </div>
              <button onClick={async () => {
                try { setBusy(p.id); await exitFn({ data: { positionId: p.id } }); toast.success("Exit submitted"); refresh(); }
                catch (e) { fail(e); } finally { setBusy(null); }
              }} disabled={busy === p.id}
                className="rounded-md border border-border px-3 py-1.5 text-xs disabled:opacity-60">Sell now</button>
            </div>
          ))}
        </div>
      </section>

      <section className="panel p-6 mt-4 mb-8">
        <h2 className="font-semibold">Closed snipes</h2>
        {!data?.closed?.length && <p className="mt-3 text-sm text-muted-foreground">No closed trades yet.</p>}
        <div className="mt-3 space-y-2">
          {(data?.closed ?? []).map(p => (
            <div key={p.id} className="flex items-center justify-between gap-3 rounded-lg border border-border p-3 text-sm">
              <div>
                <div className="font-mono font-semibold">{p.symbol}</div>
                <div className="text-xs text-muted-foreground font-mono">{p.exit_reason}</div>
              </div>
              <div className={`font-mono text-sm ${Number(p.pnl_sol ?? 0) >= 0 ? "text-success" : "text-destructive"}`}>
                {Number(p.pnl_sol ?? 0) >= 0 ? "+" : ""}{Number(p.pnl_sol ?? 0).toFixed(4)} SOL
              </div>
            </div>
          ))}
        </div>
      </section>
    </AppShell>
  );
}

function Num({ label, value, onChange, step = 1 }: { label: string; value: number; step?: number; onChange: (v: number) => void }) {
  return (
    <div>
      <label className="text-xs font-mono uppercase text-muted-foreground">{label}</label>
      <input type="number" step={step} value={value} onChange={e => onChange(Number(e.target.value))}
        className="mt-1 w-full rounded-md bg-input border border-border px-3 py-2 text-sm outline-none focus:border-primary font-mono" />
    </div>
  );
}

function Toggle({ label, desc, value, onChange }: { label: string; desc: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <button type="button" onClick={() => onChange(!value)}
      className={`text-left p-4 rounded-lg border transition ${value ? "border-primary bg-primary/10" : "border-border"}`}>
      <div className="flex items-center justify-between gap-3">
        <span className="text-sm font-medium">{label}</span>
        <span className={`text-[10px] font-mono uppercase ${value ? "text-primary" : "text-muted-foreground"}`}>{value ? "on" : "off"}</span>
      </div>
      <p className="mt-1 text-xs text-muted-foreground">{desc}</p>
    </button>
  );
}

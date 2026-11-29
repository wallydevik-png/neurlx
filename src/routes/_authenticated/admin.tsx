import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { AppShell, PageHeader } from "@/components/AppShell";
import { getWalletVault, saveTradingWalletKey, removeTradingWalletKey } from "@/lib/memecoin.functions";
import {
  getMemecoinOutcomeAdmin, approveMemecoinScoringSuggestion, rollbackMemecoinScoringConfig,
} from "@/lib/memecoinAdmin.functions";
import { KeyRound, Lock, ShieldAlert, TrendingUp, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authenticated/admin")({
  head: () => ({
    meta: [
      { title: "Admin & Scoring Review — NeurlX" },
      { name: "description", content: "Admin-only wallet controls, forward-test analytics, and human-approved memecoin scoring versions." },
      { property: "og:title", content: "Admin & Scoring Review — NeurlX" },
      { property: "og:description", content: "Review memecoin forward tests and approve or roll back scoring versions." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AdminVault,
});

type Group = {
  key: string;
  horizons: Record<"5m" | "15m" | "60m", {
    sampleSize: number; winRate: number | null; meanReturn: number | null; medianReturn: number | null; worstReturn: number | null;
  }>;
};

function AdminVault() {
  const vaultFn = useServerFn(getWalletVault);
  const saveFn = useServerFn(saveTradingWalletKey);
  const removeFn = useServerFn(removeTradingWalletKey);
  const adminFn = useServerFn(getMemecoinOutcomeAdmin);
  const approveFn = useServerFn(approveMemecoinScoringSuggestion);
  const rollbackFn = useServerFn(rollbackMemecoinScoringConfig);
  const qc = useQueryClient();

  const { data, isLoading } = useQuery({ queryKey: ["wallet-vault"], queryFn: () => vaultFn() });
  const { data: outcomes } = useQuery({ queryKey: ["memecoin-outcome-admin"], queryFn: () => adminFn() });
  const [secret, setSecret] = useState("");
  const [busy, setBusy] = useState(false);

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["wallet-vault"] });
    qc.invalidateQueries({ queryKey: ["memecoin-outcome-admin"] });
  };

  async function save() {
    if (!secret.trim()) return;
    try {
      setBusy(true);
      const r = await saveFn({ data: { secretKey: secret } });
      setSecret("");
      toast.success(`Trading wallet stored: ${r.publicKey.slice(0, 6)}…${r.publicKey.slice(-4)}`);
      refresh();
    } catch (e) { toast.error(e instanceof Error ? e.message : "Failed to store key"); }
    finally { setBusy(false); }
  }

  async function remove() {
    try { setBusy(true); await removeFn(); toast.success("Key removed; auto-trading disabled"); refresh(); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Failed"); }
    finally { setBusy(false); }
  }

  async function approve(key: string, direction: "tighten" | "review") {
    try {
      setBusy(true);
      await approveFn({ data: { key, direction } });
      toast.success("New scoring version approved and activated");
      refresh();
    } catch (e) { toast.error(e instanceof Error ? e.message : "Approval failed"); }
    finally { setBusy(false); }
  }

  async function rollback(version: number) {
    try {
      setBusy(true);
      await rollbackFn({ data: { version } });
      toast.success(`Rolled back by activating a new version based on v${version}`);
      refresh();
    } catch (e) { toast.error(e instanceof Error ? e.message : "Rollback failed"); }
    finally { setBusy(false); }
  }

  if (isLoading) {
    return <AppShell><div className="panel p-6 text-sm text-muted-foreground">Checking access…</div></AppShell>;
  }

  if (!data?.isAdmin) {
    return (
      <AppShell>
        <PageHeader title="Admin review" subtitle="Restricted area." />
        <div className="panel p-8 mt-4 text-center">
          <Lock className="w-8 h-8 mx-auto text-muted-foreground" />
          <p className="mt-3 text-sm text-muted-foreground">This area is restricted to platform administrators.</p>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <PageHeader
        title="Admin & Scoring Review"
        subtitle="Forward-test evidence is advisory. Every scoring activation or rollback requires an explicit administrator decision and is versioned for audit."
      />

      <section className="panel p-6 mt-4">
        <h2 className="font-semibold flex items-center gap-2"><TrendingUp className="w-4 h-4" /> Forward-test outcomes</h2>
        <p className="mt-2 text-sm text-muted-foreground">Returns are measured from each persisted signal’s entry reference price. Missing prices remain unresolved rather than being fabricated.</p>
        <div className="mt-5 grid gap-5 xl:grid-cols-2">
          <OutcomeTable title="By score bucket" groups={outcomes?.scoreBuckets ?? []} />
          <OutcomeTable title="By risk flag" groups={outcomes?.riskFlags ?? []} />
        </div>
      </section>

      <section className="panel p-6 mt-4">
        <h2 className="font-semibold">Suggested scoring adjustments</h2>
        <p className="mt-2 text-xs text-warning">Suggestions appear only with at least 30 resolved 60-minute samples. Forward tests can overfit small regimes, suffer survivor bias, and fail out of sample. Approval never happens automatically.</p>
        <div className="mt-4 space-y-3">
          {!outcomes?.suggestions.length && <p className="text-sm text-muted-foreground">No bucket has enough resolved samples for a suggestion.</p>}
          {outcomes?.suggestions.map(suggestion => (
            <div key={suggestion.key} className="rounded-lg border border-border p-4 flex items-start justify-between gap-4 flex-wrap">
              <div className="max-w-2xl">
                <div className="font-mono text-sm">Score bucket {suggestion.key} · n={suggestion.sampleSize}</div>
                <p className="mt-1 text-sm text-muted-foreground">{suggestion.reason}</p>
                <p className="mt-2 text-xs text-warning">{suggestion.overfittingWarning}</p>
              </div>
              <Button size="sm" disabled={busy} onClick={() => void approve(suggestion.key, suggestion.direction)}>
                Approve new version
              </Button>
            </div>
          ))}
        </div>
      </section>

      <section className="panel p-6 mt-4">
        <h2 className="font-semibold">Scoring versions</h2>
        <p className="mt-2 text-sm text-muted-foreground">Active now: v{outcomes?.activeVersion?.version ?? 1}. Rollback activates a new audited version copied from the selected historical version.</p>
        <div className="mt-4 space-y-2">
          {(outcomes?.versions ?? []).map(version => (
            <div key={version.id} className="flex items-center justify-between gap-3 rounded-lg border border-border p-3 text-sm">
              <div>
                <span className="font-mono">v{version.version}</span>
                <span className="ml-2 text-xs uppercase text-muted-foreground">{version.status}</span>
                <div className="text-xs text-muted-foreground">{version.suggestion_key ?? "initial defaults"}{version.sample_size ? ` · n=${version.sample_size}` : ""}</div>
              </div>
              {version.status !== "active" && (
                <Button variant="outline" size="sm" disabled={busy} onClick={() => void rollback(version.version)}>
                  <RotateCcw /> Roll back here
                </Button>
              )}
            </div>
          ))}
        </div>
      </section>

      <section className="panel p-6 mt-4">
        <h2 className="font-semibold flex items-center gap-2"><KeyRound className="w-4 h-4" /> Legacy wallet vault</h2>
        {data.wallet?.hasKey ? (
          <div className="mt-4 space-y-2 text-sm">
            <div className="font-mono break-all">{data.wallet.public_key}</div>
            <div className="text-xs text-muted-foreground font-mono">balance {data.sol != null ? `${data.sol.toFixed(4)} SOL` : "unavailable"} · key stored</div>
            <button onClick={remove} disabled={busy} className="mt-3 rounded-md border border-destructive/40 text-destructive px-4 py-2 text-sm disabled:opacity-60">Remove key & stop auto-trading</button>
          </div>
        ) : <p className="mt-3 text-sm text-muted-foreground">No legacy trading key stored.</p>}
      </section>

      <section className="panel p-6 mt-4 mb-8">
        <h2 className="font-semibold">{data.wallet?.hasKey ? "Replace legacy key" : "Add legacy key"}</h2>
        <p className="mt-2 text-sm text-muted-foreground max-w-2xl">This legacy key is not the per-user Trading Vault funding source. Keep it separate from user deposit vaults.</p>
        <textarea value={secret} onChange={e => setSecret(e.target.value)} rows={3} placeholder="Base58 private key"
          className="mt-4 w-full rounded-md bg-input border border-border px-3 py-2 text-sm font-mono outline-none focus:border-primary" />
        <div className="mt-3 flex items-center gap-3">
          <button onClick={save} disabled={busy || !secret.trim()} className="rounded-md bg-primary px-5 py-2 text-sm font-medium text-primary-foreground disabled:opacity-60">Encrypt & store</button>
          <span className="text-xs text-warning inline-flex items-center gap-1"><ShieldAlert className="w-3.5 h-3.5" /> Never share this key with anyone.</span>
        </div>
      </section>
    </AppShell>
  );
}

function OutcomeTable({ title, groups }: { title: string; groups: Group[] }) {
  return (
    <div>
      <h3 className="text-sm font-medium">{title}</h3>
      <div className="mt-3 space-y-3">
        {!groups.length && <p className="text-sm text-muted-foreground">No outcome samples yet.</p>}
        {groups.map(group => (
          <div key={group.key} className="rounded-lg border border-border p-3">
            <div className="font-mono text-sm">{group.key}</div>
            <div className="mt-2 grid grid-cols-3 gap-2 text-xs">
              {(["5m", "15m", "60m"] as const).map(horizon => {
                const stats = group.horizons[horizon];
                return (
                  <div key={horizon} className="rounded bg-secondary/40 p-2">
                    <div className="font-mono text-muted-foreground">{horizon} · n={stats.sampleSize}</div>
                    <div className="mt-1">win {stats.winRate == null ? "—" : `${(stats.winRate * 100).toFixed(1)}%`}</div>
                    <div>mean {stats.meanReturn == null ? "—" : `${(stats.meanReturn * 100).toFixed(2)}%`}</div>
                    <div>median {stats.medianReturn == null ? "—" : `${(stats.medianReturn * 100).toFixed(2)}%`}</div>
                    <div>worst {stats.worstReturn == null ? "—" : `${(stats.worstReturn * 100).toFixed(2)}%`}</div>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

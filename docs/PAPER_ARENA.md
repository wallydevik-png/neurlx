# Paper Arena delivery

## Implemented

- Eight initial bots: seven presets and one control. Every account starts with $1,000,000 paper USD, with a hard $1,000,000 starting-balance cap. Configurable bot count is capped at 12; balance/count changes take effect on reset.
- Paper account records are owner-readable and server-writable only. No arena domain module imports custody, signing, or swap submission code. Market orchestration passes observations into the paper engine.
- Shared scans and union price reads; on-chain rug checks are independent of bot count and user-specific concentration thresholds can tighten the shared result. Paper continues independently of live autotrade.
- Pending entry and exit orders fill only on a later cycle with a fresh market observation. Liquidity and equity caps, adverse entry/exit price impact, the 3% impact ceiling, and both-leg fees are modeled. Missing chain/market infrastructure never becomes a fabricated fill.
- Control exit/entry settings are re-synced from live, including SOL-denominated buy size converted into paper USD. Other bots use paper equity sizing, still capped by pool liquidity. Shared daily-loss and loss-streak controls also restrict paper entries.
- Revision-checked database commits prevent overlapping paper cycles from double-filling. Pause/reset invalidate older in-flight revisions.
- Rolling 24-hour assessments: P&L, expectancy, win rate, profit factor, observed equity drawdown, holding time, time in market, best/worst trades and deterministic parameter/tag/exit comparisons. Ranking requires 30 closed trades.
- Evolution: at most once per 24 hours, sufficient ranked bots, only net-negative bottom-quarter non-control bots without outstanding positions retire. Children receive bounded parameter mutations and fresh paper accounts; lineage is recorded. Champion qualification requires two top-group assessments, 100 lifetime closed trades, positive expectancy, and outperformance of a ranked control.
- Human promotion checks current champion eligibility, ownership and explicit confirmation, clamps settings, preserves tighter existing risk limits and records the before/applied settings atomically. It never enables autotrade or changes custody.

## New settings and defaults

| Setting | Default |
| --- | --- |
| Enhanced live safeguards | Off |
| Time stop | 90 minutes |
| Flat-return band | ±10% |
| Break-even peak trigger | 30% |
| Break-even buffer | 2% |
| Re-entry cooldown | 180 minutes |
| Stop-loss re-entry cooldown | 720 minutes |
| SOL 60-minute change gate | -4% |
| Arena enabled | On, paper only |
| Starting paper balance | $1,000,000 per bot; hard cap $1,000,000 |
| Bot count | 8; hard cap 12 |
| Assessment interval | 6 hours |
| Minimum evolution interval | 24 hours |
| Paper equity position cap | 5% |
| Pool-liquidity position cap | 1% |
| Maximum modeled impact | 3% per fill |
| Modeled base + priority fee | 0.000105 SOL per fill, converted at observed SOL/USD |

## Verification

- Full suite: 367 tests passed across 39 files, including 32 new tests for exits, paper accounting, liquidity floors, next-cycle fills, rankings, mutation bounds, champion rules, control sizing, custody separation and concurrent revision commits.
- Latest automatic typecheck/build signal: build OK. No separate manual production build was run, in accordance with the platform workflow.
- Signed-in test-user browser checks: seeded control/presets, pause persisted after reload, restart, paper cycle, confirmed reset persisted, and desktop/mobile screenshots. No browser runtime errors or horizontal mobile page overflow.
- Real market scan produced queued paper positions and an assessment; database reads confirmed those records. No real-money trade was requested or executed by the paper path.
- Database privileges verified: paper account UPDATE unavailable to authenticated browsers; paper cycle function unavailable to browser roles; owner RLS enabled.

## Limitations and exceptions

- Optional LLM peer review is not implemented. The assessment is deterministic and cannot train a neural network.
- Live memecoin records do not currently persist realized slippage suitable for a modeled-versus-actual comparison. No actual-fill comparison is fabricated.
- Long-term champion promotion and scheduled evolution have regression coverage but have not accumulated enough real market history for end-to-end qualification. Paper profit does not establish live profitability.
- Assessments use overlapping rolling 24-hour windows. This is a transparent optimization tournament, not independent out-of-sample validation.
- External calls are shared across paper bots, but existing live trade rug-checks retain their own settings/size-dependent verification; they are never skipped to meet a paper API-call target.
- Paper history reads are paginated and capped at 20,000 rows per table per user per cycle; exceeding the budget defers safely rather than using incomplete statistics. Historical positions remain preserved; very long-running arenas will eventually need archival/aggregation. The dashboard shows bounded recent history (500 trades, 1,000 snapshots, 100 events).
- No new cron schedule was added; continuous operation relies on the existing autonomous cron invoking the updated endpoint. Published deployment and uninterrupted long-term cron execution were not verified here.
- Drizzle remains a development-only migration-tool dependency because the platform's mandatory migration tool requires its configuration and journal. Removing those files would break future schema updates. Runtime code does not use Drizzle ORM. Applied migrations are recorded in the tool-managed migration directory; the initial authored SQL also exists under the project's original migration directory.

## Files

- `src/lib/memecoin/exitRules.ts`, `exitRules.test.ts`
- `src/lib/arena/model.ts`, `fills.ts`, `cycle.ts`, `metrics.ts`, `evolution.ts`, `promotion.ts`, `engine.server.ts`
- `src/lib/arena/arena.test.ts`, `isolation.test.ts`, `engine.server.test.ts`
- `src/lib/arena.functions.ts`
- `src/lib/memecoin/arenaCoordinator.server.ts`, `engine.server.ts`, `scanner.server.ts`
- `src/lib/memecoin.functions.ts`
- `src/routes/_authenticated/arena.tsx`, `memecoin.tsx`
- `src/routes/api/public/cron.autonomous.ts`
- `src/components/AppShell.tsx`
- `supabase/migrations/20261202030000_paper_arena.sql`
- Tool-generated migrations: `drizzle/migrations/0001_paper_arena.sql`, `0002_paper_champion_promotion.sql`, `0003_paper_read_only_grants.sql`, and associated journal/snapshots.
- Automatically regenerated: `src/integrations/supabase/types.ts`, `src/routeTree.gen.ts`
- `AGENTS.md`, `roadmap.md`, `docs/PAPER_ARENA.md`
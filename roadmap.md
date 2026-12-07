# NeurlX upgrade roadmap

- [x] A: faster memecoin discovery, live candidates, bounded cycle loops, batched cron, faster confirmation polling
- [x] B: fail-closed on-chain rug checks with cached definitive results, settings, signal audit data
- [x] C: forward-test signal outcome recorder and budgeted resolution cron
- [x] D: outcome analytics, admin review, versioned human-approved scoring config and rollback
- [x] E: optional private transaction routing, default off, guarded signed-transaction passthrough
- [x] F: loss-streak cooldowns for memecoin and autonomous broker entries
- [x] G: optional post-approval LLM debate/veto with audit transcripts and daily caps
- [x] Verify full tests, typecheck, production build, and runtime paths
- [x] Apply required TanStack security package update and reverify

## Paper arena
- [x] Shared exit rules and opt-in live safeguards, persisted re-entry cooldowns
- [x] Isolated paper accounts, realistic next-cycle fills, shared market data, atomic cycle persistence
- [x] Scheduled metrics, ranking, bounded evolution, champions and human-approved promotion
- [x] Arena dashboard, bot details, curves, controls and audit history
- [x] Regression tests, full suite, preview validation and schema verification
- [x] Document migration-tool dependency exception and remaining limitations
- [x] Isolate seed/evolved paper daily loss caps, expose owner settings, apply migration, and verify persistence and risk regressions (378 tests passed; signed-in save/reload verified)

## All-Father observers
- [ ] Remove requested Arena labels and add full per-bot transaction history
- [ ] Read-only independent observer profiles, consensus and champion decisions
- [ ] Durable shadow trades and evidence gates with owner-confirmed live activation
- [ ] Existing live entry integration, atomic observer limits, demotion and kill switch preserving exits
- [ ] Decision evidence, shared-scan consensus and actual/model slippage audit
- [ ] Verify schema, safety tests, full suite and signed-in UI; document defaults and uncertainties

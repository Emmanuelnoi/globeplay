# Sprint 8 — Daily Challenge and Rankings

## Foundation checkpoint (2026-10-05)

- Sprint 7 was committed locally as `e1b6a8c`; Sprint 8 started on `feat/sprint-8-daily-rankings`. Nothing was pushed.
- A frozen six-capital snapshot generates three deterministic UTC-day stages. Separate content/generator/scoring versions, a golden-date fixture and canonical regeneration prevent accidental changes or trusted caller totals.
- Pure journey transitions retain hints and feedback, enforce ordered answers and pin the exact owner/date/versions through rollover. Streaks deduplicate UTC completion dates without erasing lifetime history after a gap. No durable daily storage is implemented yet.
- Ranking read-model contracts define UTC periods, one best result per player, competition ties, bounded public pseudonyms and an own-rank projection outside the visible page. Ranked quiz version 1 is medium/ten-question only; Daily has its own three-stage format.
- **Security boundary:** these are pure contracts/read models, not protected ingestion. Parsing a `server-v1` marker does not verify a result. Only a future server-issued run and protected acceptance transaction may feed Rankings; local/offline and legacy results are not competitive proof.
- The locked design spec is `.ulpi/design/daily-rankings.md`. No production UI changed at this checkpoint; browser acceptance is not claimed.
- Verification: 593 tests across 84 files, full lint, type checking, production build and changed-file formatting passed. Daily adds 30 tests and Rankings adds six; malformed dates, incompatible versions/owners, forged totals, duplicate hints and ranking privacy/ties are covered.

Next: durable Daily progress and runner integration, server-issued competitive runs and reviewed database acceptance, Rankings UI, explicit aggregate-only sharing, notification queue and responsive/accessibility acceptance. Preserve generator option order when reusing expedition controls; their existing presentation shuffle must be bypassed for Daily.

No live Supabase migrations, account deletion or secret changes were performed. Sprint 6's deferred live account/provider checks and independent expedition content/screen-reader review remain release gates.

## Local Daily runner increment (2026-10-05)

- Daily is a lazy subview of the existing expedition dock, with Explore/Quiz/Library entries and strict dated practice links. Country search, seeded choices, keyboard feedback/review and engine-owned routes work without adding an overlay or primary mode.
- Owner/day/version-separated IndexedDB checkpoints use atomic compare-and-swap revisions. Hints, feedback and personal bests survive refresh/replay; elapsed time is committed with task transitions and explicit Save & exit/date switches, not measured as competitive timing. Refresh can lose elapsed time since the last checkpoint.
- Pending saves retain the original owner, block unsafe navigation and offer retry or explicit discard/reload. Device recovery includes Daily checkpoints atomically, excludes account-owned records and refuses unsupported device formats. Spoiler-safe result download exports only canonical date/version/aggregate scores on an explicit click.
- This increment does not implement ranked acceptance, cloud Daily sync or Rankings UI. No live database changes, account deletion, commit or push were performed.

## Protected Daily preparation (2026-10-05)

- Added an ordered server transition kernel and a disabled-by-default `/api/daily` route. Cookie-verified owners, strict same-origin bounded inputs and service-only RPCs separate competitive actions from local/imported progress. Hints are recorded before answers; scores are recomputed, not submitted by the browser.
- The additive SQL proposal uses a private no-client-access namespace, one run per account/UTC date, database clock expiry/duration, revision CAS and request receipts. Completion/results/receipts commit together. Matching retries replay before revision/expiry checks. No SQL was applied; the local UI makes no competitive API calls.
- Local PostgreSQL tests cover privileges, owner isolation, stale revisions, duplicate/altered request IDs, atomic failure/retry, expiry and account cascades. These tests do not substitute for hosted concurrent-connection/deployment review. The frozen public practice content is not an anti-bot mechanism.
- The latest desktop/mobile browser run passed all ten Daily/all-five-expedition checks. Fixed cached worker response URL handling and separated busy preview state from real prerequisite warnings.
- Verification: 629 tests across 90 files, lint, type checking through the production build, formatting and diff checks passed. The final affected API/kernel tests also passed after adding feedback explanations. Built-server smoke verified disabled 503, forged-score 400 and private no-store/no-referrer headers. A scoped Next header rule prevents the global policy overriding the private API rule. The temporary smoke server was closed.

Next: protected quiz issuance, competitive Daily UI/consent and hosted deployment gates, Rankings reads/UI, notification queue and product-wide acceptance. Sprint 8 is not complete. Nothing committed or pushed.

## Local implementation complete; hosted release gated (2026-10-07)

- The remaining local Sprint 8 implementation is in place: protected competitive quiz routes and database proposals, explicit opt-in, ranked Daily, public Rankings, notification receipts, coarse consent-gated observability contracts, offline/reduced-motion/accessibility handling, and release/privacy notes. `SPRINT8_EVENT_MAP.md` records the collection boundary. Competitive Daily, quiz and Rankings remain disabled by default; proposals have not been applied to Supabase.
- Verification: production `pnpm build`, `pnpm lint`, `pnpm typecheck` and `git diff --check` passed. Targeted Chromium and mobile Chromium Playwright checks for competitive play and Rankings passed 12/12, including mocked signed-in consent/retry, disabled service states, retained/offline public snapshot, keyboard/accessibility, no-WebGL and narrow-layout flows. Daily browser acceptance and focused component/API checks passed earlier in this implementation.
- The broad Vitest run completed 670 tests but four workers timed out starting under resource pressure. Rerunning those four affected files serially passed all 27 tests; total completed test cases across those runs: 697 passed, with no known assertion failures. This is not a single clean full-suite run; rerun the complete suite serially or on CI with adequate workers before release.
- Remaining before enabling hosted competitive play: review/apply the proposal migrations in the intended Supabase project; verify least-privilege grants/RLS and service-only RPCs; exercise simultaneous claims, retries, expiry, UTC rollover and rate budgets against hosted PostgreSQL; confirm rollback and monitoring. Competitive flags must stay off until these gates pass.
- Remaining product/release gates: review account export/deletion cascade scope and perform hosted cancellation/deletion tests; validate live authentication and cloud consent without using real user data; finish independent expedition content and screen-reader review; approve privacy/operational copy, production deployment and monitoring.

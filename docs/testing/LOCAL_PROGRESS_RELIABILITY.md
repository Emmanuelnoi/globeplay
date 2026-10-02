# Sprint 4 / Phase 2 — Durable exploration

The workspace now starts local persistence in a separate dynamic import after
hydration. Search and the globe loader do not wait for IndexedDB or migrations.
The status line lives in the existing dock, never in an overlay over the globe.

## Behavior

- Discoveries remain first-discovery records: selecting the same country again
  does not increment history, reset its first date, or enqueue duplicate writes.
- A new discovery and its UUID-keyed outbox operation commit in one transaction.
  Failure rolls back both. Only a completed transaction produces saved feedback.
- Exploration before hydration is buffered and merged with migrated discoveries.
  Unsaved intent stays in memory after failures and can be explicitly retried;
  leaving/reloading before saving can lose that unsaved intent, as the UI warns.
- Reload restores committed discoveries and queue entries. Online/offline events
  only change a network hint; they are not proof of server availability or sync.
- BroadcastChannel hints and focus/visibility refresh keep same-origin tabs aligned.
  Database transactions, not messages, provide duplicate-write protection.
- Dock collapse settings use the validated versioned envelope, retain the old key,
  and preserve edits made before hydration. Broken/newer settings are never replaced.
- Cleanup removes listeners, closes channels/connections, and ignores late startup.

## Queue contract

Cloud delivery is **not enabled** in this phase. Anonymous queue entries remain on
this device, including after reconnect. The UI explicitly says cloud sync is not
connected. There are no pretend acknowledgments and no network writes.

The injectable outbox runner is tested against a fake transport. It gates on both
connectivity and transport/account eligibility, preserves idempotency keys, retries
with exponential backoff (capped at five attempts and five-minute delay), and only
removes an unchanged operation after a matching receipt. Terminal failures remain
queued. Error metadata is generic and never copies remote error bodies or tokens.
Sprint 6 must supply authenticated/account-scoped transport, entity merge rules,
server-side idempotency, and any cross-tab delivery coordination before enabling it.

## Inspection and verification

- `pnpm exec vitest run --maxWorkers=1`
- `pnpm build`
- `pnpm exec playwright test e2e/local-progress.spec.ts`

Explore countries, observe saved/queued counts, reload, then toggle browser offline
and explore another country without reloading. Reconnect and verify the queue is
retained. Collapse a dock, reload, and verify its preference returns.

The browser suite also covers legacy discovery/settings retention, blocked storage,
quota rollback/manual retry, and cross-tab duplicate protection. Unit tests cover
pre-hydration races and transport backoff. Quota failures are simulated; these tests
do not establish physical Safari/phone eviction behavior.

Offline **startup/reload**, service-worker updates, cache cleanup, export/recovery
UI, and storage-pressure policies remain Phase 3 work. Phase 1 documentation records
its earlier storage-only scope; this document describes the active integration.

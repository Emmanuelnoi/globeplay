# Sprint 4 / Phase 1 — Local progress foundation

Status: storage foundation only. No live exploration hydration, automatic app startup,
offline indicator, cloud transport, or service worker yet. These belong to later phases.

## Entry point and ownership

`src/lib/storage/local-progress.ts` exposes `initializeLocalProgress()`; importing it
does not open databases or touch browser globals. Call it explicitly on the client
in Phase 2, outside the globe initialization path, and close the returned connection
on disposal. Repositories validate records on reads and writes.

- New IndexedDB: `globeplay-local-progress`, database version 1.
- Version-1 envelopes: sessions, legacy stats snapshots, discoveries, achievements,
  outbox operations. Settings have a separate validated localStorage envelope.
- Repositories are currently insert-only: identical replay is a no-op; different
  data under an existing ID is refused. Phase 2 will add entity-specific atomic
  progress/outbox writes, not a generic overwrite method.
- An outbox record is local data, not proof of cloud delivery. Migration itself
  does not create cloud writes. Authentication/cloud reconciliation is Sprint 6.

## Legacy inventory

| Database (version 1) | Source store/key | Destination |
| --- | --- | --- |
| `quiz-stats-db` | `sessions` / `id` | sessions |
| `quiz-stats-db` | `meta` / `id` (`user_stats_v1`) | stats snapshot |
| `country-discoveries-db` | `discoveries` / `countryCode` | discoveries |
| `achievements-db` | `achievements` / `id` | achievements |

The adapter reads existing databases without upgrading them. Aborted creation
requests leave no empty legacy database for new users. Unsupported database
versions or missing stores stop initialization without clearing anything.

Only same-origin storage is accessible: changing the domain, scheme, or port
does not automatically expose Angular's old progress. Cross-origin transfer needs
a separately approved export/import flow. Tests use synthetic Angular-shaped
fixtures, not production user records.

## Migration guarantees and limits

1. Capture each legacy database's stores in one readonly transaction.
2. Record a pending journal with source count and type-aware SHA-256 checksum.
3. Validate/normalize records; retain every raw record in a source archive.
4. Commit destination records, raw archive, and committed journal together in one
   destination transaction per source store.
5. Verify archive counts/checksums and imported destination checksums; mark complete.

An interruption before commit rolls back all writes in that transaction. An
interruption after commit resumes verification. Concurrent migrations serialize
their writes through IndexedDB; repeated runs do not duplicate records. Transactions
are **not atomic across separate databases**.

Original Angular databases and the source archive are retained, including malformed,
unsupported, and conflicting records. There is no automatic deletion under storage
pressure. Errors propagate to the caller; Phase 2 owns visible failure/retry states.
Diagnostic journals contain counts/checksums/status, not raw user records. The raw
archive is local recovery data and must not be sent to external telemetry.

Country codes resolve through the existing catalog into canonical alpha-3 IDs.
Overlapping alpha-2/alpha-3 discovery records preserve the earliest discovery,
latest interaction, and maximum interaction count rather than inventing additional
interactions by summing. Raw histories remain available. `bird-watcher` keeps its
original ID and unlock, marked archived; it is not renamed to an expedition award.

Legacy stats remain a validated historical snapshot. They are not latest-wins
cloud aggregates; future stats writes must derive from canonical session history.
Completed migration source snapshots are immutable: changed Angular records cause
a safe refusal, not silent overwrite. Stop concurrent Angular writes during cutover;
source reconciliation and recovery tooling are later work.

`createSettingsRepository(storage)` can read the existing
`globeplay-workbench-collapse-v1` key without mutating it. An explicit write uses
`globeplay-settings-v1` and retains the original key. Newer/malformed envelopes are
refused, not replaced. Other legacy localStorage keys (auth, accessibility,
question-generation history) remain untouched; their consumers own future migration.

## Inspection

Run `pnpm exec vitest run src/lib/storage/storage.test.ts --maxWorkers=1`.
The focused suite covers legacy parity, archived unlocks, canonical aliases,
invalid/conflicting records, interruption/retry, transaction rollback under simulated
quota failure, concurrent migration, corruption detection, newer schemas, connection
closure on upgrade, settings retention, and durable outbox records.

These tests use `fake-indexeddb`; they do not prove real-browser quota/eviction or
Safari behavior. Browser reload/offline coverage comes with the Phase 2 integration.
No visible UI change is expected in this phase. Do not claim current discoveries
persist until the existing in-memory discovery store is connected in Phase 2.

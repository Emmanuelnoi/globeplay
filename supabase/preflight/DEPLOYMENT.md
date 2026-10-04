# Shared Supabase deployment checklist

Historical initial-deployment instructions. Steps 3–6 change the database if run; this is not a fresh-install recommendation for the existing project. During an initial installation, Next.js uploads must remain disabled throughout the checklist.

Historical initial-install checklist: the owner has since applied/reviewed the Sprint 6 core, catalog, bridge and permission hardening; hosted API acceptance passed. **Do not rerun these initial installers.** The newly approved shared-account deletion workflow uses its own [read-only review and additive rollout](../../docs/testing/ACCOUNT_DATA_CONTROLS.md); its migration has not been deployed by the agent. Never use `supabase db push` to replay SQL Editor-installed migrations blindly.

## 1. Confirm the project and pause writes

- Select the existing shared Angular/Next.js Supabase project. Privately check its project reference against both apps' configuration; do not share passwords or keys.
- Arrange a real progress-write pause for all users of both apps, including background uploads/retries and any admin jobs. Closing your own browser is not sufficient if other clients remain active. If you cannot ensure this, stop and arrange maintenance first.
- Keep the verified private export. It contains 36 quizzes, 58 discoveries, and 10 auth users/profiles; the targeted progress restore/import passed locally. This was not a complete hosted Auth/provider/storage disaster-recovery rehearsal.
- If data has changed since that export, take and verify a fresh export while writes are paused. Never restore a dump over the live project as a deployment step.
- Confirm Angular's progress requests use signed-in sessions. Permission hardening removes unauthenticated (`anon` role) table access; local guest exploration is unaffected, but anonymous cloud-table requests will fail.

## 2. Repeat read-only preflight

In the project's SQL Editor, run each whole file separately:

1. [`schema_read_only.sql`](schema_read_only.sql)
2. [`legacy_data_read_only.sql`](legacy_data_read_only.sql)

Required: auth prerequisites present, no pre-existing `globeplay_*` objects/private schema, reviewed column/index/constraint/trigger definitions unchanged, and zero invalid/orphan/duplicate/unknown-country blockers. Baseline counts should be 36 quizzes and 58 discoveries unless a newer verified export establishes different totals. Save the aggregate results privately.

**Stop for review on any mismatch.** Do not remove existing objects to make preflight pass. These scripts return multiple result sets; inspect all of them, not only the final table.

## 3. Install the independent core

Open [`202610020001_modern_progress.sql`](../migrations/202610020001_modern_progress.sql), copy the **entire file**, and run it as database administrator in SQL Editor. It creates the independent tables, owner-only read policies, and authenticated write RPCs. It does not import old history.

Require a successful run before proceeding. Each deployment file has its own transaction; the complete four-file deployment is **not** one atomic transaction.

## 4. Seed canonical countries

Run the entire [`202610020002_country_catalog.sql`](../migrations/202610020002_country_catalog.sql). Check:

```sql
select count(*) as country_catalog_rows from public.globeplay_country_catalog;
```

Expected: **239**. Otherwise stop. Do not enable uploads between core installation and bridge installation.

## 5. Install the optional compatibility bridge and import history

Run the entire [`install_angular_bridge.sql`](../bridges/install_angular_bridge.sql). Initial import and bridge installation commit together. The bridge mirrors supported progress writes in both directions and uses the shared transaction write gate. It serializes bridged writes across accounts; practice quizzes stay modern-only. Angular aggregate caches/achievements are not mirrored.

**Do not rerun this installer:** trigger/function/table creation is not idempotent. Only its import functions support repeat imports, which are not needed for this first deployment.

## 6. Harden only the two legacy tables

Run the entire [`harden_legacy_permissions.sql`](harden_legacy_permissions.sql). It leaves data and RLS policies unchanged, preserves authenticated CRUD, removes other client table privileges, and leaves service-role/admin grants alone. Its effective-permission checks abort if inherited/column privileges leave unexpected access.

Expected final output for each legacy table:

- `anon`: all displayed privileges `false`.
- `authenticated`: SELECT/INSERT/UPDATE/DELETE `true`; TRUNCATE/REFERENCES/TRIGGER `false`.

## 7. Verify before resuming writes

Run [`deployment_verify_read_only.sql`](deployment_verify_read_only.sql) as administrator. It returns aggregates only and rolls back its read-only transaction.

Expected for the current verified baseline:

- Legacy and modern quizzes: **36** each. Legacy and modern discoveries: **58** each. Catalog: **239**.
- All mismatch counts: **0**. Modern receipts/native events: **0**, because modern uploads are still disabled.
- Six modern tables have RLS enabled; four legacy bridge triggers and one outgoing bridge trigger are enabled; bridge control is enabled.

Alias country codes can legitimately consolidate legacy discovery rows into fewer canonical rows; mismatch checks, not count equality alone, determine preservation. The current exported data uses canonical codes, so 58/58 is expected.

**Pause here and share only the aggregate verification results for review.** Do not enable Next.js uploads yet. Read-only administrator checks prove neither hosted JWT isolation nor concurrent-client behavior.

## 8. Hosted acceptance gates (separate test plan)

Before Next.js sync activation, use designated test accounts with actual authenticated API sessions:

- Account A sees only A's history; B cannot read/write A's records. Unauthenticated requests cannot read progress or call write RPCs. Do not substitute SQL Editor administrator results for these tests.
- Signed-in Angular can still read and update its own progress. Its supported writes appear in the modern model. Native test RPC writes project back to Angular; practice stays modern-only.
- Exact quiz/event retries do not duplicate records/counts; changed payloads with reused delivery keys fail safely.
- Overlap Angular and modern test-account writes in both orders. Verify successful completion, preserved quiz history and exact discovery counts. Account deletion/custom admin row-locking are outside the bridge write-order guarantee and need separate tests before those workflows are activated.

The hosted test procedure and account-bound adoption/retry/UI integration are still pending; schema deployment does not implement them. Decide whether to resume Angular after reviewed preservation/auth checks; leave Next.js uploads disabled until all activation gates pass. Record this deployment's file names/timestamps and reconcile CLI migration history under separate review before any future `supabase db push`; do not blindly replay SQL Editor-applied migrations.

## If any step fails

Stop immediately; save the step number and sanitized error, not credentials or row payloads. Each failing file should roll back its own transaction; if the connection is still in an aborted transaction, issue `ROLLBACK` in that connection. Confirm object state before retrying. Earlier successful files remain committed. Keep writes paused until reviewed; do not drop tables, rerun successful installers, run `db reset`, loosen permissions, or execute `supabase/legacy/supabase-schema.sql` (it drops existing tables).

If the installed bridge must be disabled, first pause all writes and review the reason. As administrator, disabling `globeplay_private.angular_bridge_control.enabled` leaves both histories intact but stops synchronization; it is not a data rollback. Keep modern uploads off and reconcile any divergence before re-enabling.

References: [Supabase SQL Editor/database overview](https://supabase.com/docs/guides/database/overview), [migration workflow](https://supabase.com/docs/guides/deployment/database-migrations), [RLS and authenticated roles](https://supabase.com/docs/guides/database/postgres/row-level-security).

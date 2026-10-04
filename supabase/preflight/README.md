# Read-only deployment review

No migration or live data changes are authorized by these checks. Run in the intended Supabase project's SQL Editor as an administrator. Confirm the dashboard project name/URL first; never paste database passwords or secret keys into chat.

For the prepared file-by-file deployment sequence and stop conditions, see [DEPLOYMENT.md](DEPLOYMENT.md). Preparing that checklist does not apply or authorize live changes.

For the **already deployed** Sprint 6 core/bridge, do not repeat the initial installers below. Shared-account deletion scope is now approved; its separate additive rollout starts with [`account_deletion_read_only.sql`](account_deletion_read_only.sql) and [account data controls](../../docs/testing/ACCOUNT_DATA_CONTROLS.md). The read-only script inventories direct/indirect Auth FK paths, DELETE triggers, gate availability/client privileges and Storage ownership counts. Non-cascading/unknown dependencies or owned files require review; do not remove data or change constraints to make a check pass. Before the new migration, the deletion function is absent; afterward require the enabled BEFORE STATEMENT gate and no anonymous/authenticated execution grant. This is not live deletion acceptance.

1. Run `schema_read_only.sql`. It uses a read-only transaction and rolls back. Review auth prerequisites, name collisions, bridge column types/defaults, unique indexes, constraints, policies and triggers. Missing Angular tables are fine for core-only deployment, but block the bridge. A partially applied modern schema needs review, not a blind rerun.
2. Only if both legacy tables/columns match the expected schema, run `legacy_data_read_only.sql`. It returns aggregate counts, not user IDs or quiz answers. Every invalid/orphan/unknown/duplicate count must be zero or explicitly resolved before importing. Nonzero active-quiz counts are informational. These checks are not exhaustive trigger-body or concurrency verification.
3. Verify a current restorable backup/export separately; SQL cannot establish this. Review any custom trigger functions privately. Arrange a write pause in both apps for bridge installation, and plan hosted A/B/anonymous and concurrent-write tests before enabling sync.

Share the preflight results for review (redact custom SQL containing secrets). Passing preflight is **not** permission to apply migrations. Core tables/RPCs and the optional legacy bridge need an explicit deployment decision afterward. Automatic sync remains disabled.

## Scoped permission hardening (separate approval required)

`harden_legacy_permissions.sql` is a **mutating** transaction, not a preflight. It removes PUBLIC/anonymous privileges on only `quiz_sessions` and `country_discoveries`, retains authenticated CRUD for Angular, and removes authenticated TRUNCATE/REFERENCES/TRIGGER. It requires enabled RLS and checks effective inherited privileges before committing; failure requires `ROLLBACK` in the same session. It leaves service-role/admin grants, policies, data, profiles, and other tables unchanged. Confirm Angular uses signed-in sessions for progress, not anonymous table access, before approval.

## Bridge concurrency

The optional bridge installs a shared transaction-level write gate: modern RPCs acquire it before entity locks, and legacy BEFORE STATEMENT triggers acquire it before row locks. This prevents the legacy-to-modern / modern-to-legacy lock inversion for supported progress writes, at the cost of serializing bridge writes across accounts. Core-only and disabled-bridge writes do not acquire the gate. Install/retire the bridge during a write pause. Custom admin SQL that locks rows before invoking RPCs and account-deletion workflows are outside this write-order guarantee and require separate testing. Hosted concurrency/auth tests remain a gate before automatic sync is enabled.

Run `node scripts/test-bridge-concurrency.mjs` with Docker available for a disposable PostgreSQL 17 multi-connection test of both write orders. It uses synthetic data, no published ports or external network, and removes its own test container afterward. The first run requires the Supabase PostgreSQL image to be present locally. PGlite unit tests additionally check gate placement, inherited-grant rollback, and bridge retirement; they do not simulate multiple database connections.

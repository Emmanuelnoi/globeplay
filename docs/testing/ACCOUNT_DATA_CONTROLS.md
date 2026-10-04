# Sprint 6 account data controls

Account export is an explicit verified-owner download of native/imported quiz history, derived discovery history and auth display name. It excludes credentials, other users, guest/device progress and operational receipts. Device backup is a different operation. Exports remain private downloads, not public leaderboard data.

Approved policy (2026-10-03): **Delete account removes the shared login and its associated cloud data in both Angular and Next.js.** Progress-only reset is a separate future feature, not an alternative behavior hidden behind Delete account. Device-local clearing remains separate.

The implementation is **disabled by default** until the deployment and acceptance steps below pass. Installation of `202610030001_account_deletion_gate.sql` deletes no data. The statement-level Auth deletion gate prevents a bridge/RPC lock-order cycle during FK cascades; core-only projects use the existing no-op gate.

The configured flow uses a same-origin, bounded POST with expected verified owner, exact `DELETE SHARED ACCOUNT` confirmation, isolated password reauthentication and a final owner recheck. Only then can the server-only Supabase admin client delete that same user. Never use a caller-selected user ID as an admin target. Existing verified shared-project FK cascades determine affected data; storage ownership or other dependencies may make Auth refuse deletion. Errors must not delete device progress or report success.

Enable only after policy/deployment/acceptance approval using private server env `SUPABASE_SECRET_KEY` and `GLOBEPLAY_ACCOUNT_DELETION_ENABLED=true`. Neither is `NEXT_PUBLIC_*`; never commit or paste the secret. No admin client is imported by browser code. A public key is not enough to enable admin deletion. Email/password reauthentication is currently required; OAuth-only users must establish a password through recovery before using this flow.

Local account permission, pending operations and cache are cleared only for the deleted owner after verified success; device learning history and immutable ownership markers stay. No full `indexedDB.deleteDatabase`, localStorage clear or legacy-schema reset. Deletion removes the login and refresh sessions, but previously issued access tokens can remain valid until expiry; sensitive operations must continue verifying the user and progress inserts depend on the existing Auth FK. Do not promise immediate global token invalidation. Private device backups must still be managed by their owner.

## Operator acceptance (not yet performed)

1. Policy approval is complete; it does **not** authorize deleting a real user's account as a test or silently applying a live migration.
2. Run [`account_deletion_read_only.sql`](../../supabase/preflight/account_deletion_read_only.sql) in the existing shared project's SQL Editor. It reads metadata/storage aggregates and rolls back; share only those results. Review Auth DELETE triggers and cascading FK paths, including both apps' progress/profile tables. Owned Storage objects or non-cascading dependencies need a separate plan; do not automatically remove or reassign files. Only after review, apply the entire [`202610030001_account_deletion_gate.sql`](../../supabase/migrations/202610030001_account_deletion_gate.sql), then rerun the read-only script. Never rerun the initial core/bridge installers or paste private keys into SQL.
3. Configure the private server-only key and flag on the intended installation. Verify anonymous/cross-origin requests remain denied and the UI displays the shared-app impact. Test cancellation, wrong password and an account switch before any destructive acceptance test.
4. With explicit test approval, use a newly created disposable account for the destructive test, never either populated hosted-test account or preserved Angular history. Confirm only that fixture's login/data is removed, unrelated users remain unchanged, and device-local progress survives. Disabling the flag stops new deletion requests; it cannot restore a deleted account.

Local mocks verify these request/owner/error/cleanup guards. Embedded PostgreSQL verifies statement-before-row ordering and owner-isolated cascades. `node scripts/test-bridge-concurrency.mjs` additionally verifies actual two-connection bridge/Auth lock schedules in a disposable, network-isolated PostgreSQL container, rolling deletion attempts back. None constitutes live deletion acceptance or applies the new migration to Supabase.

References: [Supabase user deletion](https://supabase.com/docs/guides/auth/managing-user-data), [security-definer functions](https://supabase.com/docs/guides/database/functions).

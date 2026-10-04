# Sprint 6 account data controls

Account export is an explicit verified-owner download of native/imported quiz history, derived discovery history and auth display name. It excludes credentials, other users, guest/device progress and operational receipts. Device backup is a different operation. Exports remain private downloads, not public leaderboard data.

Shared-account deletion implementation is **disabled by default**. The product owner must approve its Angular/Next.js impact and review/deploy `202610030001_account_deletion_gate.sql` before enabling it. Installation deletes no data. The statement-level Auth deletion gate prevents a bridge/RPC lock-order cycle during FK cascades; core-only projects use the existing no-op gate.

The configured flow uses a same-origin, bounded POST with expected verified owner, exact `DELETE SHARED ACCOUNT` confirmation, isolated password reauthentication and a final owner recheck. Only then can the server-only Supabase admin client delete that same user. Never use a caller-selected user ID as an admin target. Existing verified shared-project FK cascades determine affected data; storage ownership or other dependencies may make Auth refuse deletion. Errors must not delete device progress or report success.

Enable only after policy/deployment/acceptance approval using private server env `SUPABASE_SECRET_KEY` and `GLOBEPLAY_ACCOUNT_DELETION_ENABLED=true`. Neither is `NEXT_PUBLIC_*`; never commit or paste the secret. No admin client is imported by browser code. A public key is not enough to enable admin deletion. Email/password reauthentication is currently required; OAuth-only users must establish a password through recovery before using this flow.

Local account permission, pending operations and cache are cleared only for the deleted owner after verified success; device learning history and immutable ownership markers stay. No full `indexedDB.deleteDatabase`, localStorage clear or legacy-schema reset. Other devices cannot use the removed login to access/sync account data, but private device backups must still be managed by their owner.

## Operator acceptance (not yet performed)

1. Approve **shared login plus cloud data deletion in both apps**, or request a different policy. Do not enable the prepared endpoint while this choice is unresolved.
2. Review current Auth DELETE triggers and every FK referencing `auth.users`; confirm intended cascades and check storage ownership/dependencies. Apply the additive gate migration only after review. Never paste private keys into SQL or commit them.
3. Configure the private server-only key and flag on the intended installation. Verify anonymous/cross-origin requests remain denied and the UI displays the shared-app impact. Test cancellation, wrong password and an account switch before any destructive acceptance test.
4. Use a newly created disposable account for the destructive test, never either populated hosted-test account or preserved Angular history. Confirm only that fixture's login/data is removed, unrelated users remain unchanged, and device-local progress survives. Disabling the flag stops new deletion requests; it cannot restore a deleted account.

Local mocks verify these request/owner/error/cleanup guards. Embedded PostgreSQL verifies statement-before-row ordering and owner-isolated cascades. `node scripts/test-bridge-concurrency.mjs` additionally verifies actual two-connection bridge/Auth lock schedules in a disposable, network-isolated PostgreSQL container, rolling deletion attempts back. None constitutes live deletion acceptance or applies the new migration to Supabase.

References: [Supabase user deletion](https://supabase.com/docs/guides/auth/managing-user-data), [security-definer functions](https://supabase.com/docs/guides/database/functions).

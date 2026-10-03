# Sprint 6 — independent cloud progress model

Status: core/catalog/bridge and legacy permission hardening applied by the owner in Supabase; import preservation and SQL metadata checks passed (36 quizzes / 58 discoveries before test fixtures). **Hosted API acceptance passed; automatic sync remains disabled**. See [hosted test setup](../../supabase/preflight/HOSTED_TESTS.md).

Hosted tests passed with real A/B auth sessions: unauthenticated permission denial, account isolation, blocked direct/cross-account writes, quiz/event retries and conflicts, practice isolation, and overlapping legacy/modern requests in both submission orders. Native quiz snapshots and exactly two native events / three country interactions were retained. Synthetic records remain in the dedicated accounts pending approved cleanup. HTTP overlap does not force a database lock schedule; the separate local PostgreSQL test verifies deterministic gate waiting. Angular browser UI and account deletion/recovery have not been tested by this runner.

- Same Supabase project and `auth.users` accounts, independent `globeplay_*` tables. Next.js reads the modern model through `/auth/progress`, never silently falls back to Angular tables. Profile display names come from verified auth metadata. A missing migration returns unavailable, not false empty history.
- Native quizzes retain the complete question/result snapshot, difficulty, seed, practice status and content/scoring versions. Completed records are immutable. Imported Angular summaries retain missing details as `null`; they are not resumable quizzes or evidence of non-practice play.
- Discovery events have stable UUIDs. The event, country state and exact delivery receipt commit atomically; retries cannot increment twice. Legacy snapshot counts use a conservative overlap baseline, not summed aliases. These private learning records are **not trusted leaderboard scores**.
- Clients read only their own rows. Writes use bounded security-definer RPCs with fixed search paths and `auth.uid()`, not caller-supplied owners. Repositories reverify identity before/after operations and accept only matching durable receipts. No local adoption or uploads are wired yet.
- Optional `supabase/bridges/install_angular_bridge.sql` imports old history and mirrors supported quiz/discovery changes transactionally. Practice quizzes stay modern-only because Angular cannot classify them. Compatible echoes preserve richer modern data; conflicting completed history aborts the transaction. Old deletions do not delete modern history. Angular aggregate `user_stats`, achievements and profile-table caches are **not mirrored**; modern statistics must derive from canonical sessions.
- Real embedded PostgreSQL tests execute migrations, RPCs, RLS and the bridge with synthetic A/B/anonymous actors. They do not replace hosted JWT, actual schema/trigger or concurrent-connection tests. TypeScript contracts are runtime validated, not generated hosted-schema evidence.

## Deployment and bridge retirement

1. Back up existing data and review the live schema/policies/triggers. **Never run `supabase/legacy/supabase-schema.sql`: it drops existing tables.** No live migration is applied by this implementation.
   Use the [read-only preflight instructions](../../supabase/preflight/README.md) first. These scripts inspect metadata and aggregate legacy issues without modifying data; backups and hosted concurrency/isolation still need separate verification.
2. After approval, apply ordered `supabase/migrations/202610020001_modern_progress.sql` and `202610020002_country_catalog.sql`. The core works with no Angular tables. Generate hosted database types and run signed-in A/B/anonymous isolation tests before activating writes.
3. If both apps remain active, review/install the optional bridge **before enabling modern uploads**. Installation and initial import are atomic; unknown countries or conflicting history fail without discarding source rows. Import functions are repeatable; journal fingerprints track source rows. Pause progress writes during installation. Existing pre-bridge modern receipts are not retroactively projected into Angular.
4. When Angular stops writing, make a final import with the bridge enabled, verify owner/session/country totals, then run as database administrator:

```sql
update globeplay_private.angular_bridge_control set enabled = false where id;
```

The bridge has no automatic expiration. Disabling it leaves both old data and modern operations intact; removing triggers/tables is a separate reviewed cleanup.

Remaining gates: hosted-schema type generation/drift checks; account-bound adoption/reconciliation, retry/UI integration; Angular browser UI smoke tests; achievement/archive policy; account export/deletion and recovery checks. Sprint 6 is not complete.

References: [Supabase RLS](https://supabase.com/docs/guides/database/postgres/row-level-security), [database functions](https://supabase.com/docs/guides/database/functions), [PGlite](https://pglite.dev/docs/).

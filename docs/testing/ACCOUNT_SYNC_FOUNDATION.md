# Account-bound progress sync (Sprint 6)

Implemented/tested locally:

- Every read/write request pins a token verified with `getUser(token)`. SDK account switching cannot dispatch A's payload under B's newly acquired token. A post-response identity change retains A's queued operation for an exact, safe retry.
- Validated owner-scoped operations/snapshots live in namespaced IndexedDB metadata, separate from the device/guest stores and old ownerless outbox. Dependencies must agree on owner identity. Neither signing in nor constructing a runner starts delivery.
- Explicit UI quiz adoption transactionally binds only selected records to one account; replay is idempotent, cross-account transfer is rejected and device originals stay intact. Non-UUID/incomplete quizzes or imported unknown practice provenance stay device-only. Native quiz origins preserve content/scoring versions across recovery.
- Delivery is disabled until a separately versioned explicit future-progress permission is granted. Exact matching account/key receipts alone remove operations. Auth outages/switches do not consume retries; transient failures use bounded backoff (five attempts). An explicit manual retry resets only exhausted transient failures; immutable conflicts stay blocked. Pending/blocked counts prevent false sync success.
- Paginated reads stage a complete validated account snapshot before committing. Failed pages, repeated cursors, future metadata versions or conflicting completed history do not replace the cache. Cache reconciliation unions missing records, keeps native detail and never sums overlapping discovery snapshots or mixes guest/account histories.

The Account panel lazily opens verified-owner status and unchecked history review. Granting future permission starts the workspace-owned background runner; new quizzes capture owner at start and persist origin, completed claim and queue atomically. Actual first discoveries/revisits use stable events; historic aggregates are never invented as native events. Online/reload/auth transitions restart verification; offline deliveries wait. Pause retains history/queues and stops future delivery. Read-only refresh/export remain explicit actions. Auth events immediately invalidate controllers and hide old UI state.

Device recovery now excludes account queues, cloud snapshots and preferences. Minimal quiz ownership markers survive restore in the same transaction as guest history; conflicting owners block the whole restore. Restore never grants upload consent. See [account-safe recovery](./ACCOUNT_RECOVERY.md).

Account Passport consumes only its verified owner's snapshot and keeps imported unknown details separate. Export downloads only that account's cloud history. Shared-account deletion scope is approved, but activation remains disabled pending reviewed deployment/acceptance; see [account data controls](./ACCOUNT_DATA_CONTROLS.md). Old pre-claim backups cannot reconstruct assignments: users must explicitly select only their own history; local markers are not signed security certificates. No historical discovery aggregate adoption is offered.

## Hosted generated types

After private CLI login, Supabase CLI generated `src/lib/sync/hosted-database.types.ts` directly from the deployed public schema. Browser/server/request clients and modern RPC arguments use these generated types via type-only imports. The output was checked against private env values and credential patterns; it contains schema definitions, not account records. Runtime JSON/ownership validation remains necessary because generated types do not encode all constraints or permission policies.

Regenerate for the configured project's `public` schema after an approved schema change, using CLI authorization and an isolated working directory (the CLI otherwise tries to parse the application's env file). Review the generated diff before replacing the artifact. Keep access tokens/database passwords private. Default app uploads remain disabled without consent; populated hosted-test accounts must not be reused with the empty-account acceptance runner.

References: [Supabase generated types](https://supabase.com/docs/guides/api/rest/generating-types), [Auth user verification](https://supabase.com/docs/reference/javascript/auth-getuser).

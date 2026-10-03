# Account-bound sync foundation (Sprint 6, not activated)

Implemented/tested locally:

- Every read/write request pins a token verified with `getUser(token)`. SDK account switching cannot dispatch A's payload under B's newly acquired token. A post-response identity change retains A's queued operation for an exact, safe retry.
- Validated owner-scoped operations/snapshots live in namespaced IndexedDB metadata, separate from the device/guest stores and old ownerless outbox. Dependencies must agree on owner identity. Neither signing in nor constructing a runner starts delivery.
- Explicit quiz adoption transactionally binds the selected guest record to one account; repeat consent is idempotent, cross-account transfer is rejected and the guest original stays intact. This is a library primitive, not a wired consent UI. Non-UUID or incomplete quizzes cannot be adopted as completed cloud records.
- Delivery is disabled by default. Exact matching account/key receipts alone remove operations. Auth outages/switches do not consume retries; transient failures use bounded backoff (five attempts); immutable conflicts remain blocked. Manual runner calls respect retry deadlines and expose pending/blocked counts rather than claiming every completed pass means synced.
- Paginated reads stage a complete validated account snapshot before committing. Failed pages, repeated cursors, future metadata versions or conflicting completed history do not replace the cache. Cache reconciliation unions missing records, keeps native detail and never sums overlapping discovery snapshots or mixes guest/account histories.

The Account panel now lazily opens local, verified-owner sync settings: unchecked-by-default, account-scoped preference and pending/blocked counts. This preference is **not upload authorization**. No remote repository is constructed and no guest record is claimed; delivery and account-cache downloads remain absent from the browser UI. Turning the preference off retains all data. Auth events immediately hide the previous account and invalidate outstanding verification; account-keyed panels discard old feedback and late results.

Device recovery now excludes account queues, cloud snapshots and preferences. Minimal quiz ownership markers survive restore in the same transaction as guest history; conflicting owners block the whole restore. Restore never grants upload consent. See [account-safe recovery](./ACCOUNT_RECOVERY.md).

Not done: upload consent/record preview, gameplay delivery/retries, new-progress account attribution, discovery aggregate adoption, Passport reconciliation, owned-account export/deletion and browser/offline/auth recovery tests. Historical discovery aggregates must not be converted into fabricated native events. Old backups without ownership markers cannot reconstruct previous assignments; require an explicit reviewed adoption policy before enabling uploads.

## Hosted generated types

After private CLI login, Supabase CLI generated `src/lib/sync/hosted-database.types.ts` directly from the deployed public schema. Browser/server/request clients and modern RPC arguments use these generated types via type-only imports. The output was checked against private env values and credential patterns; it contains schema definitions, not account records. Runtime JSON/ownership validation remains necessary because generated types do not encode all constraints or permission policies.

Regenerate for the configured project's `public` schema after an approved schema change, using CLI authorization and an isolated working directory (the CLI otherwise tries to parse the application's env file). Review the generated diff before replacing the artifact. Keep access tokens/database passwords private. Normal app uploads stay disabled; the populated hosted-test accounts must not be reused with the empty-account acceptance runner.

References: [Supabase generated types](https://supabase.com/docs/guides/api/rest/generating-types), [Auth user verification](https://supabase.com/docs/reference/javascript/auth-getuser).

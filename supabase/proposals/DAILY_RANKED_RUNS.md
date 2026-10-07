# Daily competitive acceptance proposal

Status: **prepared, not deployed**. `/api/daily` has a server-only store adapter and is disabled by default. Do not run the SQL without a separate deployment review. The additive competitive quiz and Rankings continuation is documented in `COMPETITIVE_RANKINGS.md`.

`daily_ranked_runs.sql` is additive. It creates a private namespace and three service-only RPCs. Anonymous/authenticated clients have neither table access nor RPC execution. Its functions use a fixed search path and qualified relations; privileges are revoked in the creation transaction. See [PostgreSQL privileges](https://www.postgresql.org/docs/current/ddl-priv.html).

The application kernel reconstructs the frozen challenge and validates each ordered action. It records hints before answers and recomputes score/correctness. SQL pins issuance to today's UTC date, allows one run per account/date, and measures elapsed duration with its own clock. A row lock, revision comparison, request fingerprint and receipt protect each commit; completion and its receipt are one transaction. Matching retries replay their original response, even after expiry; changed requests conflict.

## Required before activation

- The prepared route verifies cookie identity with `getUser`, enforces same-origin JSON actions and a 2 KiB streamed-body limit, and never accepts an owner, checkpoint, score, hint history or timestamp from browser input. Server fingerprints bind the canonical owner/run/revision/action/request ID.
- For lost-response retries, the prepared route passes stale revisions to the atomic receipt lookup instead of applying the action to the new state. A matching retry replays the saved response; resume explicitly before further actions.
- Keep `GLOBEPLAY_RANKED_DAILY_ENABLED` unset/false until review. The server-only adapter requires the existing server secret and public project configuration; unavailable RPCs fail closed. Never use a `NEXT_PUBLIC_` competitive flag/secret or reuse client-writable legacy leaderboard rows. Offline runs are not competitive proof.
- Keep the explicit competitive-play consent/availability flow and recovery tests. Local completion must not automatically invoke the competitive API. The proposal now persists atomic per-account/minute issue, read and commit budgets and prunes old windows; deployment still needs an independent edge/network budget.
- Review new Auth cascade paths with the existing deletion gate and account export scope. Runs, receipts and results cascade with their account; no installation deletes existing accounts. Review retention before deployment.
- Run hosted concurrent-connection tests, privilege inventory, expiry/UTC-rollover tests and rollback review. Local PGlite tests exercise CAS/receipt semantics but do not establish hosted concurrent lock scheduling.
- Publish only bounded pseudonyms/aggregate results through the separate Rankings proposal, not checkpoint answers or account IDs. This Daily file does not expose a public read RPC.

This validates accepted inputs, not human play. The deterministic geography snapshot is public in local practice; automation, prior knowledge and multiple accounts are not prevented. Rate/abuse controls and the competitive policy require review before release. Local learning remains usable without this deployment.

Rollback starts by disabling `GLOBEPLAY_RANKED_DAILY_ENABLED`. Preserve accepted data while removing service execution grants; do not drop tables or reset the shared Supabase project automatically.

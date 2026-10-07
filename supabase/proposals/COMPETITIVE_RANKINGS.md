# Competitive quiz and Rankings proposal

Status: **local proposal complete; not deployed**. Apply nothing automatically and keep `GLOBEPLAY_RANKED_DAILY_ENABLED`, `GLOBEPLAY_RANKED_QUIZ_ENABLED`, and `GLOBEPLAY_RANKINGS_ENABLED` unset or false until every gate below passes.

## Prepared implementation

Apply order for a reviewed isolated environment is `daily_ranked_runs.sql`, then `competitive_quiz_rankings.sql`. The first proposal owns the private schema, Daily CAS/receipts and the atomic persisted request-budget primitive. The second adds four-mode medium/ten quiz runs, server-clock 45-second scoring, timeout/skip handling, quiz receipts, bounded store-assigned pseudonyms, and aggregate-only Rankings RPCs.

The database ranks every eligible accepted result before applying the public limit, selects one best result per owner, preserves competition ties, and can return the verified actor's own row outside the visible page. It never reads legacy leaderboard or local/cloud summary tables. Anonymous and authenticated roles cannot invoke proposal RPCs or read private tables; the application uses a non-persisted secret client behind disabled-by-default server routes.

Request receipts are checked before revision, expiry, completion, and budget checks so an exact lost-response retry remains idempotent. New issue/read/action requests consume persisted account/minute budgets; the atomic upsert caps concurrent first requests and old windows are pruned. A separate edge/IP budget remains a deployment requirement because anonymous public ranking traffic cannot be controlled by an account budget.

## Blocking deployment gates

- Review SQL, fixed search paths, grants, Auth cascade effects, pseudonym collision behavior, retention, export, deletion, and backup/restore with database and privacy owners. New private runs, receipts, aliases, budgets, and results must be explicitly added to account export/deletion documentation.
- Run the proposals against a disposable hosted Supabase project, then verify privilege inventory as `anon`, `authenticated`, and `service_role`. PGlite tests cover contracts and transactions but not hosted connection scheduling, pool behavior, statement timeouts, or provider policy.
- Run adversarial concurrent issuance/commit/receipt/budget tests with separate hosted connections, including a lost response after commit, a changed payload reusing a request ID, actor deletion races, expiry, UTC rollover, and simultaneous last-question completion.
- Add reviewed edge request limits, monitoring with no raw answers/identity, retention jobs, operational alerts, and a documented incident owner. Do not log bearer tokens, private questions, answers, owner UUIDs, email, or database error details.
- Complete human screen-reader/content review and live migration approval. Local tests must not be described as deployed anti-cheat or verified human play.

## Activation and rollback

Deploy SQL first with all flags false. Verify `globeplay_competitive_status()` through the protected server adapter, then enable Daily, quiz, and Rankings separately with smoke and rollback checks after each flag. Schema/RPC failures must continue to report unavailable rather than fabricate readiness.

Rollback begins by disabling all three flags. Revoke service execution grants if containment is needed, while preserving accepted records for reviewed recovery/export. Do not drop the private schema, reset the shared project, delete accounts, or rewrite legacy tables as an automated rollback.

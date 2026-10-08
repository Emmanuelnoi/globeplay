# Sprint 6 — cloud progress checkpoint

Status: shared Angular tables are canonical. Read-only compatibility is implemented; no migration applied, remote progress uploaded, or automatic sync enabled.

- `quiz_sessions`, `country_discoveries` and `profiles` are read through owner-bound, validated, paginated adapters. `GET /auth/progress?entity=quizzes|discoveries|profile` verifies the cookie identity and returns private/no-store pages. No caller-selected owner, writes or local imports are allowed. Account UI/reconciliation integration remains pending.
- Legacy quiz summaries intentionally leave prompts, difficulty and practice classification unknown: these fields were never stored. Completed-session column mapping matches Angular; practice uploads are refused until the shared schema can distinguish them. Aggregate `user_stats` caches are not blindly merged.
- The earlier isolated progress-table migration is now a **superseded proposal** under `supabase/proposals/`, not an active migration. Its unwired receipt prototype must not become a separate progress source; future receipts need an atomic transaction with the shared-row write. **Never run `supabase/legacy/supabase-schema.sql`: it drops existing tables.**
- The shared reader revalidates `getUser` before/after queries and explicitly filters the bound account. Account-switch, malformed-row and provider failures do not import partial progress or report false zero totals.
- Session merges reject conflicting completed history and accept compatible answer prefixes only. Discovery snapshots preserve earliest/latest timestamps and use maximum overlapping legacy counts, not sums; this is a conservative lower bound, not exact cross-device interaction telemetry. Achievement merges preserve earned unlocks/archives and reject changed definitions. Statistics remain derived from canonical sessions.
- Database TypeScript definitions are **hand-authored compatibility contracts**, not generated/live-schema evidence. Verify the actual project schema, generate types and check drift before enabling shared writes.

A public-key, zero-row column probe succeeded for all three shared tables. It fetched no personal records and does not establish signed-in access, row-level isolation or schema-wide type equivalence.

Next gates: shared quiz-detail/practice metadata and archive/achievement storage; transactional merge/receipt writes that remain safe when Angular upserts old rows; account-bound adoption/reconciliation and retry/UI integration; authenticated A/B/anonymous RLS tests; approved account export/deletion policy; live sign-in/recovery checks. Mock repository tests do not prove database isolation. Existing Angular tables, policies and auth triggers have not been altered.

References: [Supabase RLS](https://supabase.com/docs/guides/database/postgres/row-level-security), [database types](https://supabase.com/docs/reference/javascript/typescript-support).

# Sprint 6 — cloud progress checkpoint

Status: local foundation only; no migration applied, remote progress uploaded, or automatic sync enabled.

- The additive migration creates only `globeplay_next_progress_events`, leaving Angular tables and auth triggers untouched. **Never run `supabase/legacy/supabase-schema.sql`: it drops existing tables.**
- Immutable events are keyed by owner + idempotency key. Authenticated roles may insert/read only their own rows; no client update/delete grants. This private learning history cannot award competitive ranks.
- The repository revalidates `getUser` before and after each operation, explicitly filters the bound account, paginates reads, and acknowledges only an exact persisted receipt. Account-switch, receipt-conflict, malformed payload and network failures retain queued work.
- Session merges reject conflicting completed history and accept compatible answer prefixes only. Discovery snapshots preserve earliest/latest timestamps and use maximum overlapping legacy counts, not sums; this is a conservative lower bound, not exact cross-device interaction telemetry. Achievement merges preserve earned unlocks/archives and reject changed definitions. Statistics remain derived from canonical sessions.
- Database TypeScript definitions are a **hand-authored migration contract**, not generated/live-schema evidence. Generate types and check drift after the reviewed migration is applied to an isolated development target.

Next gates: transactional account-bound adoption/reconciliation; retry/UI integration; SQL execution and authenticated A/B/anonymous RLS tests; approved account export/deletion policy; live sign-in/recovery checks. Mock repository tests do not prove database isolation. Do not apply this migration to the shared Angular project until its use, existing grants and retention requirements are reviewed.

References: [Supabase RLS](https://supabase.com/docs/guides/database/postgres/row-level-security), [database types](https://supabase.com/docs/reference/javascript/typescript-support).

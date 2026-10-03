-- SUPERSEDED PROPOSAL, NOT AN ACTIVE MIGRATION: shared Angular tables are canonical.
-- A future transactional receipt ledger may reuse this design, but only after
-- shared-row updates and acknowledgments can commit atomically. Do not apply.
begin;

create table public.globeplay_next_progress_events (
  owner_id uuid not null references auth.users(id) on delete cascade,
  idempotency_key text not null check (length(idempotency_key) between 1 and 512),
  entity text not null check (entity in ('session', 'discovery', 'achievement')),
  entity_id text not null check (length(entity_id) between 1 and 512),
  schema_version integer not null check (schema_version = 1),
  payload jsonb not null check (
    jsonb_typeof(payload) = 'object'
    and payload ? 'id' and payload ? 'schemaVersion'
    and jsonb_typeof(payload -> 'id') = 'string'
    and jsonb_typeof(payload -> 'schemaVersion') = 'number'
    and octet_length(payload::text) <= 524288
    and payload ->> 'id' = entity_id
    and payload ->> 'schemaVersion' = '1'
  ),
  created_at timestamptz not null default now(),
  primary key (owner_id, idempotency_key)
);

alter table public.globeplay_next_progress_events enable row level security;
revoke all on public.globeplay_next_progress_events from anon, authenticated;
grant select, insert on public.globeplay_next_progress_events to authenticated;

create policy next_progress_read_own on public.globeplay_next_progress_events
  for select to authenticated using ((select auth.uid()) = owner_id);
create policy next_progress_append_own on public.globeplay_next_progress_events
  for insert to authenticated with check ((select auth.uid()) = owner_id);

-- Deliberately no UPDATE/DELETE grants or policies. Retries use DO NOTHING,
-- then compare the existing immutable receipt/payload before acknowledging.
-- Private learning progress is not authoritative competitive/ranking data.
commit;

-- Standalone GlobePlay model. No dependency on Angular tables, code or triggers.
begin;
create schema globeplay_private;
revoke all on schema globeplay_private from public, anon, authenticated;

create table public.globeplay_country_catalog (
  country_id text primary key check (country_id ~ '^[A-Z]{3}$'),
  alpha2 text not null unique check (alpha2 ~ '^[A-Z]{2}$'),
  display_name text not null check (length(display_name) > 0)
);
-- The next ordered migration populates this from the packaged identity registry.
create table public.globeplay_quizzes (
  owner_id uuid not null references auth.users(id) on delete cascade,
  quiz_id uuid not null,
  model_version integer not null default 1 check (model_version = 1),
  record jsonb not null check (jsonb_typeof(record) = 'object'
    and record ? 'id' and record ->> 'id' = quiz_id::text
    and record ->> 'source' in ('native', 'legacy') and octet_length(record::text) <= 524288),
  created_at timestamptz not null default now(),
  primary key (owner_id, quiz_id)
);
create table public.globeplay_discoveries (
  owner_id uuid not null references auth.users(id) on delete cascade,
  country_id text not null references public.globeplay_country_catalog(country_id),
  first_discovered_at timestamptz not null,
  last_interacted_at timestamptz not null,
  legacy_count integer not null default 0 check (legacy_count >= 0),
  event_count integer not null default 0 check (event_count >= 0),
  primary key (owner_id, country_id),
  check (last_interacted_at >= first_discovered_at)
);
create table public.globeplay_discovery_events (
  owner_id uuid not null references auth.users(id) on delete cascade,
  event_id uuid not null,
  country_id text not null references public.globeplay_country_catalog(country_id),
  source text not null check (source in ('click','hover','search','comparison','migration','quiz','globe','facts')),
  occurred_at timestamptz not null,
  primary key (owner_id, event_id)
);
create table public.globeplay_delivery_receipts (
  owner_id uuid not null references auth.users(id) on delete cascade,
  delivery_key text not null check (length(delivery_key) between 1 and 512),
  entity text not null check (entity in ('quiz','discovery')),
  entity_id text not null,
  request jsonb not null,
  created_at timestamptz not null default now(),
  primary key (owner_id, delivery_key)
);
create table public.globeplay_migration_journal (
  owner_id uuid not null references auth.users(id) on delete cascade,
  source_table text not null,
  source_id text not null,
  fingerprint text not null,
  imported_at timestamptz not null default now(),
  primary key (owner_id, source_table, source_id)
);

alter table public.globeplay_country_catalog enable row level security;
create policy catalog_read on public.globeplay_country_catalog for select to authenticated using (true);
do $$ declare t text; begin
  foreach t in array array['globeplay_quizzes','globeplay_discoveries','globeplay_discovery_events','globeplay_delivery_receipts','globeplay_migration_journal'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy read_own on public.%I for select to authenticated using ((select auth.uid()) = owner_id)', t);
    execute format('revoke all on public.%I from public, anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
  end loop;
end $$;
revoke all on public.globeplay_country_catalog from public, anon, authenticated;
grant select on public.globeplay_country_catalog to authenticated;

-- Functions are the only write path. Fixed search_path and server-verified auth.uid;
-- no caller-supplied owner, and no client-side competitive/rank authority.
-- Core-only writes need no cross-app gate. The optional bridge replaces this
-- helper to serialize its legacy/modern write paths BEFORE either locks rows.
create function globeplay_private.lock_progress_writes()
returns void language plpgsql set search_path=pg_catalog as $$
begin
  return;
end $$;
revoke all on function globeplay_private.lock_progress_writes() from public, anon, authenticated;

create function public.globeplay_save_quiz(p_key text, p_session jsonb, p_content_version text, p_scoring_version text)
returns jsonb language plpgsql security definer set search_path = pg_catalog as $$
declare actor uuid := auth.uid(); qid uuid; doc jsonb; request jsonb; previous jsonb; d jsonb;
begin
  if actor is null then raise exception 'Authentication required' using errcode='42501'; end if;
  perform globeplay_private.lock_progress_writes();
  if length(p_key) not between 1 and 512 or p_key is null or
     length(p_content_version) not between 1 and 100 or p_content_version is null or
     octet_length(p_content_version)>100 or
     length(p_scoring_version) not between 1 and 100 or p_scoring_version is null or
     octet_length(p_scoring_version)>100 or
     p_session is null or octet_length(p_session::text) > 500000 then raise exception 'Invalid quiz request'; end if;
  qid := (p_session ->> 'id')::uuid; d := p_session -> 'data';
  if jsonb_typeof(p_session) is distinct from 'object' or
     p_session -> 'schemaVersion' is distinct from '1'::jsonb or
     jsonb_typeof(p_session -> 'id') is distinct from 'string' or
     coalesce(p_session ->> 'id','') !~* '^([0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}|00000000-0000-0000-0000-000000000000|ffffffff-ffff-ffff-ffff-ffffffffffff)$' or
     jsonb_typeof(d) is distinct from 'object' or
     jsonb_typeof(d -> 'id') is distinct from 'string' or
     d -> 'completed' is distinct from 'true'::jsonb or
     jsonb_typeof(d -> 'configuration') is distinct from 'object' or
     jsonb_typeof(d #> '{configuration,mode}') is distinct from 'string' or
     jsonb_typeof(d #> '{configuration,difficulty}') is distinct from 'string' or
     jsonb_typeof(d #> '{configuration,questionCount}') is distinct from 'number' or
     (d #>> '{configuration,questionCount}')::numeric <> trunc((d #>> '{configuration,questionCount}')::numeric) or
     (d #> '{configuration,seed}' is not null and jsonb_typeof(d #> '{configuration,seed}') <> 'string') or
     jsonb_typeof(d -> 'finalScore') is distinct from 'number' or
     jsonb_typeof(d -> 'bestStreak') is distinct from 'number' or
     (d ->> 'bestStreak')::numeric <> trunc((d ->> 'bestStreak')::numeric) or
     jsonb_typeof(d -> 'startTime') is distinct from 'string' or
     jsonb_typeof(d -> 'endTime') is distinct from 'string' or
     coalesce(d ->> 'startTime','') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}T([01][0-9]|2[0-3]):[0-5][0-9](:[0-5][0-9](\.[0-9]+)?)?(Z|[+-]([01][0-9]|2[0-3]):[0-5][0-9])$' or
     coalesce(d ->> 'endTime','') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}T([01][0-9]|2[0-3]):[0-5][0-9](:[0-5][0-9](\.[0-9]+)?)?(Z|[+-]([01][0-9]|2[0-3]):[0-5][0-9])$' or
     qid is null or p_session ->> 'schemaVersion' is distinct from '1' or
     d ->> 'id' is distinct from qid::text or d ->> 'completed' is distinct from 'true' or
     jsonb_typeof(d -> 'questions') is distinct from 'array' or jsonb_typeof(d -> 'results') is distinct from 'array' or
     d #>> '{configuration,mode}' not in ('find-country','capital-match','flag-id','facts-guess','explore-learn') or
     d #>> '{configuration,mode}' is null or
     d #>> '{configuration,difficulty}' not in ('easy','medium','hard') or d #>> '{configuration,difficulty}' is null or
     jsonb_array_length(d -> 'questions') not between 1 and 100 or
     (d #>> '{configuration,questionCount}')::integer is distinct from jsonb_array_length(d -> 'questions') or
     jsonb_array_length(d -> 'results') <> jsonb_array_length(d -> 'questions') or
     (d ->> 'finalScore')::numeric < 0 or d ->> 'finalScore' is null or
     (d ->> 'finalScore')::numeric > 1.7976931348623157e308 or
     (d ->> 'bestStreak')::integer < 0 or d ->> 'bestStreak' is null or
     d ->> 'startTime' is null or d ->> 'endTime' is null or
     (d ->> 'endTime')::timestamptz < (d ->> 'startTime')::timestamptz or
     (d #> '{configuration,practice}' is not null and jsonb_typeof(d #> '{configuration,practice}') <> 'boolean')
     then raise exception 'Invalid completed quiz'; end if;
  -- Validate snapshots at the database boundary too, not only in the app.
  if exists (
    select 1 from jsonb_array_elements(d -> 'questions') with ordinality q(value,n)
    join jsonb_array_elements(d -> 'results') with ordinality r(value,n) using(n)
    where jsonb_typeof(q.value) <> 'object' or jsonb_typeof(r.value) <> 'object'
      or coalesce(length(q.value ->> 'id'),0)=0
      or jsonb_typeof(q.value -> 'id') is distinct from 'string'
      or jsonb_typeof(q.value -> 'type') is distinct from 'string'
      or q.value ->> 'type' not in ('find-country','capital-match','flag-id','facts-guess','explore-learn')
      or (q.value ? 'choices' and (jsonb_typeof(q.value -> 'choices') <> 'array'
        or exists(select 1 from jsonb_array_elements(case when jsonb_typeof(q.value -> 'choices')='array' then q.value -> 'choices' else '[]'::jsonb end) choice where jsonb_typeof(choice) <> 'string')))
      or (q.value ? 'metadata' and jsonb_typeof(q.value -> 'metadata') <> 'object')
      or jsonb_typeof(q.value -> 'prompt') is distinct from 'string'
      or jsonb_typeof(q.value -> 'correctAnswer') is distinct from 'string'
      or r.value ->> 'questionId' is distinct from q.value ->> 'id'
      or jsonb_typeof(r.value -> 'questionId') is distinct from 'string'
      or jsonb_typeof(r.value -> 'correctAnswer') is distinct from 'string'
      or r.value ->> 'correctAnswer' is distinct from q.value ->> 'correctAnswer'
      or jsonb_typeof(r.value -> 'selectedAnswer') is distinct from 'string'
      or jsonb_typeof(r.value -> 'isCorrect') is distinct from 'boolean'
      or jsonb_typeof(r.value -> 'timeSpent') is distinct from 'number'
      or (r.value ->> 'timeSpent')::numeric < 0
      or (r.value ->> 'timeSpent')::numeric > 1.7976931348623157e308
      or jsonb_typeof(r.value -> 'pointsEarned') is distinct from 'number'
      or (r.value ->> 'pointsEarned')::numeric < 0
      or (r.value ->> 'pointsEarned')::numeric > 1.7976931348623157e308
      or jsonb_typeof(r.value -> 'streakAtTime') is distinct from 'number'
      or (r.value ->> 'streakAtTime')::numeric <> trunc((r.value ->> 'streakAtTime')::numeric)
      or (r.value ->> 'streakAtTime')::integer < 0
  ) or (select count(distinct value ->> 'id') from jsonb_array_elements(d -> 'questions')) <> jsonb_array_length(d -> 'questions')
    or (select sum((value ->> 'pointsEarned')::numeric) from jsonb_array_elements(d -> 'results')) is distinct from (d ->> 'finalScore')::numeric
    then raise exception 'Invalid question/result snapshot'; end if;
  doc := jsonb_build_object('schemaVersion',1,'id',qid,'source','native',
    'contentVersion',p_content_version,'scoringVersion',p_scoring_version,'session',p_session);
  request := doc;
  -- Lock receipt/entity together across retries and concurrent tabs.
  perform pg_advisory_xact_lock(hashtextextended(actor::text || ':quiz:' || qid::text, 0));
  select r.request into previous from public.globeplay_delivery_receipts r where r.owner_id=actor and r.delivery_key=p_key;
  if found then
    if previous is distinct from request then raise exception 'Delivery key conflict'; end if;
    return jsonb_build_object('ownerId',actor,'deliveryKey',p_key);
  end if;
  select q.record into previous from public.globeplay_quizzes q where q.owner_id=actor and q.quiz_id=qid;
  if found and previous is distinct from doc then
    if previous ->> 'source' = 'legacy' and previous #>> '{summary,mode}' = d #>> '{configuration,mode}'
      and (previous #>> '{summary,score}')::numeric = (d ->> 'finalScore')::numeric
      and (previous #>> '{summary,bestStreak}')::integer = (d ->> 'bestStreak')::integer
      and previous #>> '{summary,completed}' = 'true'
      and (previous #>> '{summary,questionCount}' is null or (previous #>> '{summary,questionCount}')::integer = jsonb_array_length(d -> 'questions'))
      and (previous #>> '{summary,correctAnswers}')::integer = (select count(*) from jsonb_array_elements(d -> 'results') where value ->> 'isCorrect'='true')
      and (previous #>> '{summary,incorrectAnswers}')::integer = (select count(*) from jsonb_array_elements(d -> 'results') where value ->> 'isCorrect'='false')
      and previous #> '{summary,results}' = d -> 'results'
      and (previous #>> '{summary,startTime}')::timestamptz = (d ->> 'startTime')::timestamptz
      and (previous #>> '{summary,endTime}')::timestamptz = (d ->> 'endTime')::timestamptz
    then update public.globeplay_quizzes set record=doc where owner_id=actor and quiz_id=qid;
    else raise exception 'Completed quiz conflict; history retained'; end if;
  end if;
  insert into public.globeplay_quizzes(owner_id,quiz_id,record) values(actor,qid,doc) on conflict do nothing;
  insert into public.globeplay_delivery_receipts(owner_id,delivery_key,entity,entity_id,request)
    values(actor,p_key,'quiz',qid::text,request);
  return jsonb_build_object('ownerId',actor,'deliveryKey',p_key);
end $$;

create function public.globeplay_record_discovery(p_event_id uuid, p_country_id text, p_source text, p_occurred_at timestamptz)
returns jsonb language plpgsql security definer set search_path = pg_catalog as $$
declare actor uuid := auth.uid(); request jsonb; previous jsonb; key text := 'discovery:' || p_event_id::text;
begin
  if actor is null then raise exception 'Authentication required' using errcode='42501'; end if;
  perform globeplay_private.lock_progress_writes();
  if p_event_id is null or p_country_id is null or p_source is null or p_occurred_at is null then raise exception 'Invalid discovery'; end if;
  request := jsonb_build_object('countryId',p_country_id,'source',p_source,'occurredAt',p_occurred_at);
  perform pg_advisory_xact_lock(hashtextextended(actor::text || ':discovery:' || p_event_id::text, 0));
  select r.request into previous from public.globeplay_delivery_receipts r where r.owner_id=actor and r.delivery_key=key;
  if found then
    if previous is distinct from request then raise exception 'Discovery event conflict'; end if;
    return jsonb_build_object('ownerId',actor,'deliveryKey',key);
  end if;
  insert into public.globeplay_discovery_events(owner_id,event_id,country_id,source,occurred_at)
    values(actor,p_event_id,p_country_id,p_source,p_occurred_at);
  insert into public.globeplay_discoveries(owner_id,country_id,first_discovered_at,last_interacted_at,event_count)
    values(actor,p_country_id,p_occurred_at,p_occurred_at,1)
    on conflict(owner_id,country_id) do update set
      first_discovered_at=least(globeplay_discoveries.first_discovered_at,excluded.first_discovered_at),
      last_interacted_at=greatest(globeplay_discoveries.last_interacted_at,excluded.last_interacted_at),
      event_count=globeplay_discoveries.event_count+1;
  insert into public.globeplay_delivery_receipts(owner_id,delivery_key,entity,entity_id,request)
    values(actor,key,'discovery',p_country_id,request);
  return jsonb_build_object('ownerId',actor,'deliveryKey',key);
end $$;
revoke all on function public.globeplay_save_quiz(text,jsonb,text,text) from public, anon;
revoke all on function public.globeplay_record_discovery(uuid,text,text,timestamptz) from public, anon;
grant execute on function public.globeplay_save_quiz(text,jsonb,text,text) to authenticated;
grant execute on function public.globeplay_record_discovery(uuid,text,text,timestamptz) to authenticated;
commit;

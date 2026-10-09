-- OPTIONAL temporary bridge. Apply only after core migrations + live-schema review.
-- Install/import/project in one transaction; failure leaves both source tables intact.
-- Core model/functions continue to work if this bridge is never installed/disabled.
begin;
create table globeplay_private.angular_bridge_control (
  id boolean primary key default true check (id), enabled boolean not null
);
insert into globeplay_private.angular_bridge_control(id,enabled) values(true,true);

-- One transaction-scoped gate for BOTH apps. A row-level trigger is too late:
-- Angular already holds a legacy row while the modern RPC holds a modern row.
-- BEFORE STATEMENT triggers acquire this gate before legacy row locks; RPCs
-- acquire it before their entity locks. This deliberately trades bridge write
-- throughput for safe lock ordering. Core-only/retired bridge writes skip it.
create or replace function globeplay_private.lock_progress_writes()
returns void language plpgsql security definer set search_path=pg_catalog as $$
begin
  if (select enabled from globeplay_private.angular_bridge_control where id) then
    perform pg_advisory_xact_lock(184726391, 1);
  end if;
end $$;
create function globeplay_private.angular_write_gate()
returns trigger language plpgsql security definer set search_path=pg_catalog as $$
begin
  perform globeplay_private.lock_progress_writes();
  return null;
end $$;
create trigger globeplay_angular_quiz_write_gate before insert or update or delete on public.quiz_sessions
  for each statement execute function globeplay_private.angular_write_gate();
create trigger globeplay_angular_discovery_write_gate before insert or update or delete on public.country_discoveries
  for each statement execute function globeplay_private.angular_write_gate();

create function globeplay_private.import_angular_quiz(p_row jsonb)
returns void language plpgsql security definer set search_path=pg_catalog as $$
declare actor uuid := (p_row ->> 'user_id')::uuid; qid uuid := (p_row ->> 'id')::uuid;
  doc jsonb; previous jsonb; d jsonb;
begin
  if auth.uid() is not null and auth.uid() <> actor then raise exception 'Account mismatch' using errcode='42501'; end if;
  perform globeplay_private.lock_progress_writes();
  perform pg_advisory_xact_lock(hashtextextended(actor::text || ':quiz:' || qid::text,0));
  doc := jsonb_build_object('schemaVersion',1,'id',qid,'source','legacy','summary',jsonb_build_object(
    'id',qid,'mode',p_row ->> 'mode','score',(p_row ->> 'score')::integer,
    'bestStreak',(p_row ->> 'best_streak')::integer,'completed',(p_row ->> 'completed')::boolean,
    'questionCount',nullif((p_row ->> 'total_questions')::integer,0),
    'correctAnswers',(p_row ->> 'correct_answers')::integer,'incorrectAnswers',(p_row ->> 'incorrect_answers')::integer,
    'timeTaken',(p_row ->> 'time_taken')::integer,'results',p_row -> 'results',
    'startTime',(p_row ->> 'start_time')::timestamptz,'endTime',(p_row ->> 'end_time')::timestamptz,
    'difficulty',null,'questions',null,'practice',null));
  if actor is null or qid is null or
     p_row ->> 'mode' is null or p_row ->> 'mode' not in ('find-country','capital-match','flag-id','facts-guess','explore-learn') or
     p_row ->> 'completed' is null or p_row ->> 'start_time' is null or
     exists (select 1 from unnest(array['score','best_streak','total_questions','correct_answers','incorrect_answers']) k
       where p_row ->> k is null or (p_row ->> k)::integer < 0) or
     (p_row ->> 'time_taken')::integer < 0 or
     (p_row ->> 'end_time')::timestamptz < (p_row ->> 'start_time')::timestamptz or
     (p_row ->> 'completed' = 'true' and p_row ->> 'end_time' is null) or
     (p_row -> 'results' is not null and p_row -> 'results' <> 'null'::jsonb and jsonb_typeof(p_row -> 'results') <> 'array')
     then raise exception 'Invalid legacy quiz; source preserved'; end if;
  select q.record into previous from public.globeplay_quizzes q where q.owner_id=actor and q.quiz_id=qid;
  -- Angular omits question snapshots on download and re-uploads total_questions=0.
  -- Zero means unknown, not a changed completed quiz. Preserve known metadata.
  if found and previous ->> 'source'='legacy' and p_row ->> 'total_questions'='0' then
    doc := jsonb_set(doc,'{summary,questionCount}',previous #> '{summary,questionCount}');
  end if;
  if found and previous ->> 'source' = 'native' then
    d := previous #> '{session,data}';
    if (d #>> '{configuration,practice}')::boolean is true or
       previous #>> '{session,data,configuration,mode}' is distinct from p_row ->> 'mode' or
       (d ->> 'finalScore')::numeric is distinct from (p_row ->> 'score')::numeric or
       (d ->> 'bestStreak')::integer is distinct from (p_row ->> 'best_streak')::integer or
       d -> 'results' is distinct from p_row -> 'results' or
       ((p_row ->> 'total_questions')::integer > 0 and jsonb_array_length(d -> 'questions') is distinct from (p_row ->> 'total_questions')::integer) or
       (select count(*) from jsonb_array_elements(d -> 'results') where value ->> 'isCorrect'='true') is distinct from (p_row ->> 'correct_answers')::bigint or
       (select count(*) from jsonb_array_elements(d -> 'results') where value ->> 'isCorrect'='false') is distinct from (p_row ->> 'incorrect_answers')::bigint or
       (d ->> 'completed')::boolean is distinct from (p_row ->> 'completed')::boolean or
       (d ->> 'startTime')::timestamptz is distinct from (p_row ->> 'start_time')::timestamptz or
       (d ->> 'endTime')::timestamptz is distinct from (p_row ->> 'end_time')::timestamptz
       then raise exception 'Legacy quiz conflicts with modern history; update refused'; end if;
    -- Compatible echoes never replace richer prompts/difficulty/practice metadata.
  elsif found and previous #>> '{summary,completed}' = 'true' and previous is distinct from doc then
    -- A later known count may enrich an unknown count, but no other completed
    -- field may change, and a conflicting nonzero count is still rejected.
    if previous #>> '{summary,questionCount}' is null and
       (previous #- '{summary,questionCount}') = (doc #- '{summary,questionCount}') then
      update public.globeplay_quizzes set record=doc where owner_id=actor and quiz_id=qid;
    else raise exception 'Completed legacy quiz conflict; update refused'; end if;
  else
    insert into public.globeplay_quizzes(owner_id,quiz_id,record)
      values(actor,qid,doc) on conflict(owner_id,quiz_id) do update set record=excluded.record;
  end if;
  insert into public.globeplay_migration_journal(owner_id,source_table,source_id,fingerprint)
    values(actor,'quiz_sessions',qid::text,encode(sha256(convert_to(p_row::text,'UTF8')),'hex'))
    on conflict(owner_id,source_table,source_id) do update set fingerprint=excluded.fingerprint
    where globeplay_migration_journal.fingerprint <> excluded.fingerprint;
end $$;

create function globeplay_private.import_angular_discovery(p_row jsonb)
returns void language plpgsql security definer set search_path=pg_catalog as $$
declare actor uuid := (p_row ->> 'user_id')::uuid; country text; baseline integer;
begin
  if auth.uid() is not null and auth.uid() <> actor then raise exception 'Account mismatch' using errcode='42501'; end if;
  perform globeplay_private.lock_progress_writes();
  select country_id into country from public.globeplay_country_catalog
    where country_id=upper(p_row ->> 'country_code') or alpha2=upper(p_row ->> 'country_code')
      or (country_id='XKX' and upper(p_row ->> 'country_code')='UNK');
  if country is null then raise exception 'Unknown legacy country; source preserved'; end if;
  perform pg_advisory_xact_lock(hashtextextended(actor::text || ':country:' || country,0));
  -- Incoming snapshots may already include projected native events. Only excess
  -- counts increase the legacy baseline; echoes/retries/stale aliases never sum.
  select greatest(0,(p_row ->> 'interaction_count')::integer-event_count) into baseline
    from public.globeplay_discoveries where owner_id=actor and country_id=country;
  baseline := coalesce(baseline,(p_row ->> 'interaction_count')::integer);
  insert into public.globeplay_discoveries(owner_id,country_id,first_discovered_at,last_interacted_at,legacy_count)
    values(actor,country,(p_row ->> 'first_discovered_at')::timestamptz,(p_row ->> 'last_interacted_at')::timestamptz,baseline)
    on conflict(owner_id,country_id) do update set
      first_discovered_at=least(globeplay_discoveries.first_discovered_at,excluded.first_discovered_at),
      last_interacted_at=greatest(globeplay_discoveries.last_interacted_at,excluded.last_interacted_at),
      legacy_count=greatest(globeplay_discoveries.legacy_count,excluded.legacy_count);
  insert into public.globeplay_migration_journal(owner_id,source_table,source_id,fingerprint)
    values(actor,'country_discoveries',p_row ->> 'id',encode(sha256(convert_to(p_row::text,'UTF8')),'hex'))
    on conflict(owner_id,source_table,source_id) do update set fingerprint=excluded.fingerprint
    where globeplay_migration_journal.fingerprint <> excluded.fingerprint;
end $$;

create function globeplay_private.angular_incoming()
returns trigger language plpgsql security definer set search_path=pg_catalog as $$
begin
  if not (select enabled from globeplay_private.angular_bridge_control where id) then return new; end if;
  if tg_table_name='quiz_sessions' then perform globeplay_private.import_angular_quiz(to_jsonb(new));
  else perform globeplay_private.import_angular_discovery(to_jsonb(new)); end if;
  return new;
end $$;
create trigger globeplay_angular_quiz_incoming after insert or update on public.quiz_sessions
  for each row execute function globeplay_private.angular_incoming();
create trigger globeplay_angular_discovery_incoming after insert or update on public.country_discoveries
  for each row execute function globeplay_private.angular_incoming();

-- Supported modern results are projected when their durable receipt commits.
-- Projection and receipt are in the SAME transaction, never a browser dual-write.
create function globeplay_private.angular_outgoing()
returns trigger language plpgsql security definer set search_path=pg_catalog as $$
declare d jsonb; state public.globeplay_discoveries%rowtype; wire text; current_owner uuid;
begin
  if not (select enabled from globeplay_private.angular_bridge_control where id) then return new; end if;
  if new.entity='quiz' then
    d := new.request #> '{session,data}';
    if (d #>> '{configuration,practice}')::boolean is true then return new; end if;
    select user_id into current_owner from public.quiz_sessions where id=new.entity_id::uuid;
    if found and current_owner <> new.owner_id then raise exception 'Legacy quiz ID belongs to another account'; end if;
    insert into public.quiz_sessions(id,user_id,mode,score,total_questions,correct_answers,incorrect_answers,best_streak,time_taken,completed,start_time,end_time,results)
      select new.entity_id::uuid,new.owner_id,d #>> '{configuration,mode}',(d ->> 'finalScore')::integer,
        jsonb_array_length(d -> 'questions'),
        (select count(*) from jsonb_array_elements(d -> 'results') r where (r ->> 'isCorrect')::boolean),
        (select count(*) from jsonb_array_elements(d -> 'results') r where not (r ->> 'isCorrect')::boolean),
        (d ->> 'bestStreak')::integer,
        (select round(coalesce(sum((r ->> 'timeSpent')::numeric),0)) from jsonb_array_elements(d -> 'results') r),
        true,(d ->> 'startTime')::timestamptz,(d ->> 'endTime')::timestamptz,d -> 'results'
      on conflict(id) do update set mode=excluded.mode,score=excluded.score,total_questions=excluded.total_questions,
        correct_answers=excluded.correct_answers,incorrect_answers=excluded.incorrect_answers,best_streak=excluded.best_streak,
        time_taken=excluded.time_taken,completed=excluded.completed,start_time=excluded.start_time,end_time=excluded.end_time,results=excluded.results;
  else
    select * into state from public.globeplay_discoveries where owner_id=new.owner_id and country_id=new.entity_id;
    select country_code into wire from public.country_discoveries
      where user_id=new.owner_id and country_code in (state.country_id,(select alpha2 from public.globeplay_country_catalog where country_id=state.country_id))
      order by country_code limit 1;
    wire := coalesce(wire,state.country_id);
    insert into public.country_discoveries(user_id,country_code,country_name,discovery_method,first_discovered_at,last_interacted_at,interaction_count)
      values(new.owner_id,wire,(select display_name from public.globeplay_country_catalog where country_id=state.country_id),new.request ->> 'source',state.first_discovered_at,state.last_interacted_at,state.legacy_count+state.event_count)
      on conflict(user_id,country_code) do update set first_discovered_at=excluded.first_discovered_at,
        last_interacted_at=excluded.last_interacted_at,interaction_count=excluded.interaction_count;
  end if;
  return new;
end $$;
create trigger globeplay_angular_outgoing after insert on public.globeplay_delivery_receipts
  for each row execute function globeplay_private.angular_outgoing();

-- Re-running these imports is safe; missing details stay unknown, no fabricated data.
select globeplay_private.import_angular_quiz(to_jsonb(q)) from public.quiz_sessions q;
select globeplay_private.import_angular_discovery(to_jsonb(d)) from public.country_discoveries d;
revoke all on all functions in schema globeplay_private from public, anon, authenticated;
commit;

-- AFTER all four deployment files, BEFORE allowing any progress writes.
-- Administrator-only aggregate inspection, not an authenticated JWT/RLS test.
begin transaction read only;
set local statement_timeout = '30s';
set local lock_timeout = '3s';

select
  (select count(*) from public.quiz_sessions) as legacy_quizzes,
  (select count(*) from public.globeplay_quizzes) as modern_quizzes,
  (select count(*) from public.country_discoveries) as legacy_discoveries,
  (select count(*) from public.globeplay_discoveries) as modern_discoveries,
  (select count(*) from public.globeplay_country_catalog) as country_catalog_rows,
  (select count(*) from public.globeplay_discovery_events) as native_events,
  (select count(*) from public.globeplay_delivery_receipts) as receipts;

-- Compare every imported legacy field, including JSON results and unknown details.
with expected as (
  select q.user_id,q.id,jsonb_build_object(
    'id',q.id,'mode',q.mode,'score',q.score,'bestStreak',q.best_streak,
    'completed',q.completed,'questionCount',nullif(q.total_questions,0),
    'correctAnswers',q.correct_answers,'incorrectAnswers',q.incorrect_answers,
    'timeTaken',q.time_taken,'results',q.results,'startTime',q.start_time,
    'endTime',q.end_time,'difficulty',null,'questions',null,'practice',null) summary
  from public.quiz_sessions q
)
select count(*) filter(where m.quiz_id is null or m.record->>'source' is distinct from 'legacy'
  or ((m.record->'summary') - 'startTime' - 'endTime') is distinct from (e.summary - 'startTime' - 'endTime')
  or (m.record#>>'{summary,startTime}')::timestamptz is distinct from (e.summary->>'startTime')::timestamptz
  or (m.record#>>'{summary,endTime}')::timestamptz is distinct from (e.summary->>'endTime')::timestamptz) as quiz_mismatches
from expected e left join public.globeplay_quizzes m on m.owner_id=e.user_id and m.quiz_id=e.id;

with expected as (
  select d.user_id,c.country_id,min(d.first_discovered_at) first_time,
    max(d.last_interacted_at) last_time,max(d.interaction_count) baseline
  from public.country_discoveries d left join public.globeplay_country_catalog c
    on c.country_id=upper(d.country_code) or c.alpha2=upper(d.country_code)
      or (c.country_id='XKX' and upper(d.country_code)='UNK')
  group by d.user_id,c.country_id
)
select count(*) filter(where e.country_id is null or m.country_id is null
  or m.first_discovered_at is distinct from e.first_time
  or m.last_interacted_at is distinct from e.last_time
  or m.legacy_count is distinct from e.baseline or m.event_count is distinct from 0) as discovery_mismatches
from expected e left join public.globeplay_discoveries m on m.owner_id=e.user_id and m.country_id=e.country_id;

select
  (select count(*) from public.globeplay_quizzes m where not exists
    (select 1 from public.quiz_sessions q where q.user_id=m.owner_id and q.id=m.quiz_id)) as unexpected_quizzes,
  (select count(*) from public.globeplay_discoveries m where not exists
    (select 1 from public.country_discoveries d join public.globeplay_country_catalog c
      on c.country_id=upper(d.country_code) or c.alpha2=upper(d.country_code)
        or (c.country_id='XKX' and upper(d.country_code)='UNK')
      where d.user_id=m.owner_id and c.country_id=m.country_id)) as unexpected_discoveries,
  (select count(*) from public.quiz_sessions q where not exists
    (select 1 from public.globeplay_migration_journal j where j.owner_id=q.user_id and j.source_table='quiz_sessions' and j.source_id=q.id::text)) as missing_quiz_journal_entries,
  (select count(*) from public.country_discoveries d where not exists
    (select 1 from public.globeplay_migration_journal j where j.owner_id=d.user_id and j.source_table='country_discoveries' and j.source_id=d.id::text)) as missing_discovery_journal_entries;

select count(*) as modern_tables_with_rls
from pg_class c join pg_namespace n on n.oid=c.relnamespace
where n.nspname='public' and c.relrowsecurity and c.relname in
  ('globeplay_country_catalog','globeplay_quizzes','globeplay_discoveries','globeplay_discovery_events','globeplay_delivery_receipts','globeplay_migration_journal');
select count(*) as enabled_legacy_bridge_triggers from pg_trigger t
where t.tgrelid in ('public.quiz_sessions'::regclass,'public.country_discoveries'::regclass)
  and t.tgname in ('globeplay_angular_quiz_write_gate','globeplay_angular_discovery_write_gate',
    'globeplay_angular_quiz_incoming','globeplay_angular_discovery_incoming') and t.tgenabled='O';
select enabled as bridge_enabled from globeplay_private.angular_bridge_control where id;
select count(*) as enabled_outgoing_bridge_triggers from pg_trigger t
where t.tgrelid='public.globeplay_delivery_receipts'::regclass
  and t.tgname='globeplay_angular_outgoing' and t.tgenabled='O';
rollback;

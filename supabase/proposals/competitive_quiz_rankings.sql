-- REVIEW PROPOSAL ONLY. Not applied or automatically deployed.
-- Requires daily_ranked_runs.sql. All mutation/read RPCs remain service-only.
begin;

create table globeplay_ranked.public_aliases (
  owner_id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null unique check(display_name ~ '^Explorer [A-Z0-9]{8}$')
);
alter table globeplay_ranked.public_aliases enable row level security;
revoke all on globeplay_ranked.public_aliases from public,anon,authenticated,service_role;

create function globeplay_ranked.ensure_public_alias()
returns trigger language plpgsql security definer set search_path=pg_catalog as $$
declare candidate text;
begin
  if exists(select 1 from globeplay_ranked.public_aliases where owner_id=new.owner_id) then return new; end if;
  loop
    candidate:='Explorer '||upper(substr(md5(new.owner_id::text||random()::text||clock_timestamp()::text),1,8));
    begin
      insert into globeplay_ranked.public_aliases(owner_id,display_name) values(new.owner_id,candidate);
      exit;
    exception when unique_violation then
      if exists(select 1 from globeplay_ranked.public_aliases where owner_id=new.owner_id) then exit; end if;
    end;
  end loop;
  return new;
end $$;
revoke all on function globeplay_ranked.ensure_public_alias() from public,anon,authenticated,service_role;

insert into globeplay_ranked.public_aliases(owner_id,display_name)
select owner_id,'Explorer '||upper(substr(md5(owner_id::text||random()::text),1,8))
from (select distinct owner_id from globeplay_ranked.daily_runs) owners
on conflict(owner_id) do nothing;
create trigger daily_public_alias before insert on globeplay_ranked.daily_runs
for each row execute function globeplay_ranked.ensure_public_alias();

create table globeplay_ranked.quiz_runs (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  mode text not null check(mode in ('find-country','capital-match','flag-id','facts-guess')),
  played_on date not null,
  issued_at timestamptz not null default clock_timestamp(),
  expires_at timestamptz not null,
  revision integer not null default 1 check(revision > 0),
  phase text not null default 'answering' check(phase in ('answering','feedback','complete')),
  question_index integer not null default 0 check(question_index between 0 and 9),
  question_started_at timestamptz not null default clock_timestamp(),
  questions jsonb not null check(jsonb_typeof(questions)='array' and jsonb_array_length(questions)=10),
  feedback jsonb,
  score integer not null default 0 check(score between 0 and 3000),
  correct_answers integer not null default 0 check(correct_answers between 0 and 10),
  unique(owner_id,mode,played_on),
  check(expires_at > issued_at)
);
create table globeplay_ranked.quiz_results (
  run_id uuid primary key references globeplay_ranked.quiz_runs(id) on delete cascade,
  score integer not null check(score between 0 and 3000),
  correct_answers integer not null check(correct_answers between 0 and 10),
  server_duration_ms integer not null check(server_duration_ms between 0 and 86400000),
  accepted_at timestamptz not null default clock_timestamp(),
  check(score <= correct_answers * 300)
);
create table globeplay_ranked.quiz_receipts (
  run_id uuid not null references globeplay_ranked.quiz_runs(id) on delete cascade,
  request_id uuid not null,
  fingerprint text not null check(fingerprint ~ '^[a-f0-9]{64}$'),
  response jsonb not null,
  primary key(run_id,request_id)
);
alter table globeplay_ranked.quiz_runs enable row level security;
alter table globeplay_ranked.quiz_results enable row level security;
alter table globeplay_ranked.quiz_receipts enable row level security;
revoke all on globeplay_ranked.quiz_runs,globeplay_ranked.quiz_results,globeplay_ranked.quiz_receipts
  from public,anon,authenticated,service_role;
create trigger quiz_public_alias before insert on globeplay_ranked.quiz_runs
for each row execute function globeplay_ranked.ensure_public_alias();

create function public.globeplay_issue_quiz(p_owner uuid,p_mode text,p_date date,p_questions jsonb)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare r globeplay_ranked.quiz_runs; q jsonb;
begin
  perform 1 from auth.users where id=p_owner for key share;
  if not found then raise exception 'Owner unavailable'; end if;
  if not globeplay_ranked.consume_request_budget(p_owner,'quiz:issue',30)
    then raise exception 'Quiz request budget exceeded'; end if;
  if p_mode not in ('find-country','capital-match','flag-id','facts-guess')
    or p_date is distinct from (clock_timestamp() at time zone 'UTC')::date
    or jsonb_typeof(p_questions) is distinct from 'array'
    or jsonb_array_length(p_questions)<>10 then raise exception 'Invalid quiz issue'; end if;
  for q in select value from jsonb_array_elements(p_questions) loop
    if q->>'type' is distinct from p_mode or nullif(q->>'id','') is null
      or nullif(q->>'prompt','') is null or nullif(q->>'correctAnswer','') is null
      or nullif(q->>'explanation','') is null or nullif(q#>>'{metadata,countryId}','') is null
      then raise exception 'Invalid quiz questions'; end if;
  end loop;
  insert into globeplay_ranked.quiz_runs(owner_id,mode,played_on,expires_at,questions)
    values(p_owner,p_mode,p_date,clock_timestamp()+interval '30 minutes',p_questions)
    on conflict(owner_id,mode,played_on) do nothing;
  select * into strict r from globeplay_ranked.quiz_runs
    where owner_id=p_owner and mode=p_mode and played_on=p_date;
  return jsonb_build_object('id',r.id,'ownerId',r.owner_id,'mode',r.mode,'date',r.played_on,
    'revision',r.revision,'phase',r.phase,'index',r.question_index,'score',r.score,
    'correctAnswers',r.correct_answers,'questionStartedAt',r.question_started_at,
    'serverNow',clock_timestamp(),'questions',r.questions,'feedback',r.feedback);
end $$;

create function public.globeplay_read_quiz(p_owner uuid,p_run uuid)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare result jsonb;
begin
  if not globeplay_ranked.consume_request_budget(p_owner,'quiz:read',120)
    then return null; end if;
  select jsonb_build_object('id',id,'ownerId',owner_id,'mode',mode,'date',played_on,
    'revision',revision,'phase',phase,'index',question_index,'score',score,
    'correctAnswers',correct_answers,'questionStartedAt',question_started_at,
    'serverNow',clock_timestamp(),'questions',questions,'feedback',feedback) into result
  from globeplay_ranked.quiz_runs where id=p_run and owner_id=p_owner;
  return result;
end;
$$;

create function public.globeplay_commit_quiz(
  p_owner uuid,p_run uuid,p_revision integer,p_request uuid,p_fingerprint text,p_action jsonb
) returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare r globeplay_ranked.quiz_runs; prior globeplay_ranked.quiz_receipts; reply jsonb;
  q jsonb; kind text; supplied text; shown text; correct boolean:=false;
  elapsed integer; remaining integer; earned integer:=0; next_feedback jsonb;
begin
  perform 1 from auth.users where id=p_owner for key share;
  if not found then raise exception 'Owner unavailable'; end if;
  select * into r from globeplay_ranked.quiz_runs where id=p_run and owner_id=p_owner for update;
  if not found then return jsonb_build_object('status','missing'); end if;
  select * into prior from globeplay_ranked.quiz_receipts where run_id=p_run and request_id=p_request;
  if found then
    if prior.fingerprint is distinct from p_fingerprint then return jsonb_build_object('status','conflict'); end if;
    return prior.response;
  end if;
  if not globeplay_ranked.consume_request_budget(p_owner,'quiz:commit',180)
    then return jsonb_build_object('status','conflict'); end if;
  if r.revision is distinct from p_revision then return jsonb_build_object('status','conflict'); end if;
  if clock_timestamp()>=r.expires_at then return jsonb_build_object('status','expired'); end if;
  if r.phase='complete' then return jsonb_build_object('status','complete'); end if;
  if p_request is null or p_fingerprint !~ '^[a-f0-9]{64}$' or jsonb_typeof(p_action) is distinct from 'object'
    then return jsonb_build_object('status','invalid'); end if;
  kind:=p_action->>'type';
  if kind in ('answer','skip') then
    if r.phase<>'answering' or (kind='answer' and (p_action - 'type' - 'answer')<>'{}'::jsonb)
      or (kind='skip' and (p_action - 'type')<>'{}'::jsonb)
      then return jsonb_build_object('status','invalid'); end if;
    q:=r.questions->r.question_index;
    elapsed:=least(45000,greatest(0,floor(extract(epoch from clock_timestamp()-r.question_started_at)*1000)))::integer;
    remaining:=greatest(0,45000-elapsed);
    supplied:=case when kind='answer' then p_action->>'answer' else 'SKIPPED' end;
    if elapsed>=45000 then shown:='TIMEOUT';
    elsif kind='skip' then shown:='SKIPPED';
    elsif supplied is null or length(supplied) not between 1 and 80 then return jsonb_build_object('status','invalid');
    else shown:=supplied; correct:=supplied=(q->>'correctAnswer'); end if;
    if correct then earned:=200+round(100.0*remaining/45000.0)::integer; end if;
    next_feedback:=jsonb_build_object('answer',shown,'correctAnswer',q->>'correctAnswer','isCorrect',correct,
      'pointsEarned',earned,'explanation',q->>'explanation','countryId',q#>>'{metadata,countryId}');
    update globeplay_ranked.quiz_runs set phase='feedback',feedback=next_feedback,
      score=score+earned,correct_answers=correct_answers+case when correct then 1 else 0 end,
      revision=revision+1 where id=p_run returning * into r;
  elsif kind='continue' then
    if r.phase<>'feedback' or (p_action - 'type')<>'{}'::jsonb
      then return jsonb_build_object('status','invalid'); end if;
    if r.question_index=9 then
      insert into globeplay_ranked.quiz_results(run_id,score,correct_answers,server_duration_ms)
        values(r.id,r.score,r.correct_answers,
          least(86400000,greatest(0,floor(extract(epoch from clock_timestamp()-r.issued_at)*1000)))::integer);
      update globeplay_ranked.quiz_runs set phase='complete',feedback=null,revision=revision+1
        where id=p_run returning * into r;
    else
      update globeplay_ranked.quiz_runs set phase='answering',question_index=question_index+1,
        question_started_at=clock_timestamp(),feedback=null,revision=revision+1
        where id=p_run returning * into r;
    end if;
  else return jsonb_build_object('status','invalid'); end if;
  reply:=jsonb_build_object('status','ready','run',jsonb_build_object(
    'id',r.id,'ownerId',r.owner_id,'mode',r.mode,'date',r.played_on,'revision',r.revision,
    'phase',r.phase,'index',r.question_index,'score',r.score,'correctAnswers',r.correct_answers,
    'questionStartedAt',r.question_started_at,'serverNow',clock_timestamp(),
    'questions',r.questions,'feedback',r.feedback));
  insert into globeplay_ranked.quiz_receipts values(p_run,p_request,p_fingerprint,reply);
  return reply;
end $$;

create function public.globeplay_read_rankings(
  p_mode text,p_period text,p_date date,p_content_version integer,p_generator_version integer,
  p_scoring_version integer,p_limit integer,p_owner uuid default null
) returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare start_date date; end_date date; result jsonb;
begin
  if p_mode not in ('daily-world','find-country','capital-match','flag-id','facts-guess')
    or p_period not in ('daily','weekly','monthly','all-time') or p_limit not between 1 and 100
    or p_content_version<>1 or p_generator_version<>1 or p_scoring_version<>1
    then raise exception 'Invalid ranking query'; end if;
  if p_owner is not null and not globeplay_ranked.consume_request_budget(p_owner,'rankings:read',120)
    then raise exception 'Ranking request budget exceeded'; end if;
  if p_period='daily' then start_date:=p_date; end_date:=p_date+1;
  elsif p_period='weekly' then start_date:=p_date-(extract(isodow from p_date)::integer-1); end_date:=start_date+7;
  elsif p_period='monthly' then start_date:=date_trunc('month',p_date)::date; end_date:=(start_date+interval '1 month')::date;
  else start_date:=date '0001-01-01'; end_date:=p_date+1; end if;
  with eligible as (
    select r.run_id id,u.owner_id,a.display_name,'daily-world'::text mode,u.played_on,r.accepted_at,
      r.score,r.correct_answers,3 total_questions,r.server_duration_ms duration_ms
    from globeplay_ranked.daily_results r join globeplay_ranked.daily_runs u on u.id=r.run_id
      join globeplay_ranked.public_aliases a on a.owner_id=u.owner_id
    where p_mode='daily-world' and u.played_on>=start_date and u.played_on<end_date
    union all
    select r.run_id,u.owner_id,a.display_name,u.mode,u.played_on,r.accepted_at,
      r.score,r.correct_answers,10,r.server_duration_ms
    from globeplay_ranked.quiz_results r join globeplay_ranked.quiz_runs u on u.id=r.run_id
      join globeplay_ranked.public_aliases a on a.owner_id=u.owner_id
    where p_mode<>'daily-world' and u.mode=p_mode and u.played_on>=start_date and u.played_on<end_date
  ), best as (
    select *,row_number() over(partition by owner_id order by score desc,correct_answers desc,duration_ms,accepted_at,id) pick
    from eligible
  ), ranked as (
    select *,rank() over(order by score desc,correct_answers desc,duration_ms) competition_rank
    from best where pick=1
  ), projected as (
    select *,jsonb_build_object('rank',competition_rank,'displayName',display_name,'score',score,
      'correctAnswers',correct_answers,'totalQuestions',total_questions,'durationMilliseconds',duration_ms,
      'isOwn',(p_owner is not null and owner_id=p_owner)) row_json from ranked
  ) select jsonb_build_object(
      'query',jsonb_build_object('mode',p_mode,'period',p_period,'date',p_date,'contentVersion',1,
        'generatorVersion',1,'scoringVersion',1,'limit',p_limit),
      'rows',coalesce((select jsonb_agg(row_json order by competition_rank,owner_id) from
        (select * from projected order by competition_rank,owner_id limit p_limit) visible),'[]'::jsonb),
      'ownRank',(select row_json from projected where owner_id=p_owner),
      'participants',(select count(*) from projected)) into result;
  return result;
end $$;

create function public.globeplay_competitive_status()
returns jsonb language sql security definer set search_path=pg_catalog as $$
  select jsonb_build_object(
    'daily',to_regprocedure('public.globeplay_issue_daily(uuid,date,jsonb)') is not null,
    'quiz',to_regprocedure('public.globeplay_issue_quiz(uuid,text,date,jsonb)') is not null,
    'rankings',to_regprocedure('public.globeplay_read_rankings(text,text,date,integer,integer,integer,integer,uuid)') is not null);
$$;

revoke all on function public.globeplay_issue_quiz(uuid,text,date,jsonb) from public,anon,authenticated;
revoke all on function public.globeplay_read_quiz(uuid,uuid) from public,anon,authenticated;
revoke all on function public.globeplay_commit_quiz(uuid,uuid,integer,uuid,text,jsonb) from public,anon,authenticated;
revoke all on function public.globeplay_read_rankings(text,text,date,integer,integer,integer,integer,uuid) from public,anon,authenticated;
revoke all on function public.globeplay_competitive_status() from public,anon,authenticated;
grant execute on function public.globeplay_issue_quiz(uuid,text,date,jsonb) to service_role;
grant execute on function public.globeplay_read_quiz(uuid,uuid) to service_role;
grant execute on function public.globeplay_commit_quiz(uuid,uuid,integer,uuid,text,jsonb) to service_role;
grant execute on function public.globeplay_read_rankings(text,text,date,integer,integer,integer,integer,uuid) to service_role;
grant execute on function public.globeplay_competitive_status() to service_role;
commit;

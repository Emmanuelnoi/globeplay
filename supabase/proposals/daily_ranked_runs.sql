-- REVIEW PROPOSAL ONLY. Not applied or automatically deployed.
-- Server-only RPCs. Never grant them to anon/authenticated or expose a secret key.
-- No legacy tables, bridges or existing progress data are changed.
begin;
create schema globeplay_ranked;
revoke all on schema globeplay_ranked from public, anon, authenticated;

create table globeplay_ranked.request_budgets (
  owner_id uuid not null references auth.users(id) on delete cascade,
  scope text not null check(length(scope) between 1 and 64),
  window_start timestamptz not null,
  request_count integer not null check(request_count > 0),
  primary key(owner_id,scope,window_start)
);

create table globeplay_ranked.daily_runs (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  played_on date not null,
  issued_at timestamptz not null default clock_timestamp(),
  expires_at timestamptz not null,
  revision integer not null default 1 check (revision > 0),
  checkpoint jsonb not null,
  unique(owner_id, played_on),
  check(expires_at > issued_at)
);
create table globeplay_ranked.daily_results (
  run_id uuid primary key references globeplay_ranked.daily_runs(id) on delete cascade,
  score integer not null check(score between 0 and 300),
  correct_answers integer not null check(correct_answers between 0 and 3),
  server_duration_ms integer not null check(server_duration_ms between 0 and 86400000),
  accepted_at timestamptz not null default clock_timestamp(),
  check(score <= correct_answers * 100)
);
create table globeplay_ranked.daily_receipts (
  run_id uuid not null references globeplay_ranked.daily_runs(id) on delete cascade,
  request_id uuid not null,
  fingerprint text not null check(fingerprint ~ '^[a-f0-9]{64}$'),
  response jsonb not null,
  primary key(run_id, request_id)
);
alter table globeplay_ranked.daily_runs enable row level security;
alter table globeplay_ranked.daily_results enable row level security;
alter table globeplay_ranked.daily_receipts enable row level security;
alter table globeplay_ranked.request_budgets enable row level security;
revoke all on all tables in schema globeplay_ranked from public, anon, authenticated, service_role;

create function globeplay_ranked.consume_request_budget(
  p_owner uuid, p_scope text, p_limit integer
) returns boolean language plpgsql security definer set search_path = pg_catalog as $$
declare bucket timestamptz:=date_trunc('minute',clock_timestamp()); used integer;
begin
  if p_limit < 1 or p_scope is null or length(p_scope) not between 1 and 64 then return false; end if;
  delete from globeplay_ranked.request_budgets
    where owner_id=p_owner and window_start<clock_timestamp()-interval '24 hours';
  insert into globeplay_ranked.request_budgets(owner_id,scope,window_start,request_count)
    values(p_owner,p_scope,bucket,1)
    on conflict(owner_id,scope,window_start) do update
      set request_count=globeplay_ranked.request_budgets.request_count+1
      where globeplay_ranked.request_budgets.request_count<p_limit
    returning request_count into used;
  return found;
end $$;
revoke all on function globeplay_ranked.consume_request_budget(uuid,text,integer) from public,anon,authenticated,service_role;

create function public.globeplay_issue_daily(p_owner uuid, p_date date, p_checkpoint jsonb)
returns jsonb language plpgsql security definer set search_path = pg_catalog as $$
declare r globeplay_ranked.daily_runs;
begin
  -- Auth row lock prevents acceptance/issuance racing an account cascade.
  perform 1 from auth.users where id=p_owner for key share;
  if not found then raise exception 'Owner unavailable'; end if;
  if not globeplay_ranked.consume_request_budget(p_owner,'daily:issue',20)
    then raise exception 'Daily request budget exceeded'; end if;
  if p_date is distinct from (clock_timestamp() at time zone 'UTC')::date
    or p_checkpoint is distinct from jsonb_build_object(
      'schemaVersion',1,'owner','account:'||p_owner::text,'date',p_date::text,
      'contentVersion',1,'generatorVersion',1,'scoringVersion',1,
      'attempts','[]'::jsonb,'phase','answering','currentHints','[]'::jsonb)
    then raise exception 'Invalid Daily issue'; end if;
  insert into globeplay_ranked.daily_runs(owner_id,played_on,expires_at,checkpoint)
    values(p_owner,p_date,clock_timestamp()+interval '24 hours',p_checkpoint)
    on conflict(owner_id,played_on) do nothing;
  select * into strict r from globeplay_ranked.daily_runs where owner_id=p_owner and played_on=p_date;
  return jsonb_build_object('id',r.id,'ownerId',r.owner_id,'date',r.played_on,'revision',r.revision,'checkpoint',r.checkpoint);
end $$;

create function public.globeplay_read_daily(p_owner uuid, p_run uuid)
returns jsonb language plpgsql security definer set search_path = pg_catalog as $$
declare result jsonb;
begin
  if not globeplay_ranked.consume_request_budget(p_owner,'daily:read',120)
    then return null; end if;
  select jsonb_build_object('id',id,'ownerId',owner_id,'date',played_on,'revision',revision,'checkpoint',checkpoint)
    into result from globeplay_ranked.daily_runs where id=p_run and owner_id=p_owner;
  return result;
end;
$$;

-- p_checkpoint and totals originate exclusively from the server evaluator.
-- The browser cannot invoke this RPC, even with a legitimate user JWT.
create function public.globeplay_commit_daily(
  p_owner uuid, p_run uuid, p_revision integer, p_request uuid,
  p_fingerprint text, p_checkpoint jsonb, p_score integer, p_correct integer
)
returns jsonb language plpgsql security definer set search_path = pg_catalog as $$
declare r globeplay_ranked.daily_runs; prior globeplay_ranked.daily_receipts; reply jsonb;
begin
  perform 1 from auth.users where id=p_owner for key share;
  if not found then raise exception 'Owner unavailable'; end if;
  select * into r from globeplay_ranked.daily_runs where id=p_run and owner_id=p_owner for update;
  if not found then return jsonb_build_object('status','missing'); end if;
  select * into prior from globeplay_ranked.daily_receipts where run_id=p_run and request_id=p_request;
  if found then
    if prior.fingerprint is distinct from p_fingerprint then return jsonb_build_object('status','conflict'); end if;
    return prior.response;
  end if;
  if not globeplay_ranked.consume_request_budget(p_owner,'daily:commit',120)
    then return jsonb_build_object('status','conflict'); end if;
  if r.revision is distinct from p_revision then return jsonb_build_object('status','conflict'); end if;
  if clock_timestamp() >= r.expires_at then return jsonb_build_object('status','expired'); end if;
  if r.checkpoint->>'phase'='complete' then return jsonb_build_object('status','complete'); end if;
  if p_fingerprint is null or p_fingerprint !~ '^[a-f0-9]{64}$'
    or p_request is null or p_checkpoint is null
    or p_checkpoint->>'owner' is distinct from 'account:'||p_owner::text
    or p_checkpoint->>'date' is distinct from r.played_on::text
    or p_checkpoint->>'schemaVersion' is distinct from '1'
    or p_checkpoint->>'contentVersion' is distinct from '1'
    or p_checkpoint->>'generatorVersion' is distinct from '1'
    or p_checkpoint->>'scoringVersion' is distinct from '1'
    or coalesce(p_checkpoint->>'phase','') not in ('answering','feedback','complete')
    or jsonb_typeof(p_checkpoint->'attempts') is distinct from 'array'
    or jsonb_typeof(p_checkpoint->'currentHints') is distinct from 'array'
    then raise exception 'Invalid Daily transition'; end if;
  if jsonb_array_length(p_checkpoint->'attempts') > 3 or jsonb_array_length(p_checkpoint->'currentHints') > 1
    then raise exception 'Invalid Daily transition'; end if;
  if p_checkpoint->>'phase'='complete' then
    if p_score is null or p_correct is null or jsonb_array_length(p_checkpoint->'attempts') <> 3
      then raise exception 'Incomplete Daily result'; end if;
    insert into globeplay_ranked.daily_results(run_id,score,correct_answers,server_duration_ms)
      values(p_run,p_score,p_correct,least(86400000,greatest(0,floor(extract(epoch from clock_timestamp()-r.issued_at)*1000)))::integer);
  elsif p_score is not null or p_correct is not null then raise exception 'Premature Daily result';
  end if;
  update globeplay_ranked.daily_runs set checkpoint=p_checkpoint,revision=revision+1 where id=p_run returning * into r;
  reply:=jsonb_build_object('status','ready','run',jsonb_build_object('id',r.id,'ownerId',r.owner_id,'date',r.played_on,'revision',r.revision,'checkpoint',r.checkpoint));
  insert into globeplay_ranked.daily_receipts values(p_run,p_request,p_fingerprint,reply);
  return reply;
end $$;

revoke all on function public.globeplay_issue_daily(uuid,date,jsonb) from public,anon,authenticated;
revoke all on function public.globeplay_read_daily(uuid,uuid) from public,anon,authenticated;
revoke all on function public.globeplay_commit_daily(uuid,uuid,integer,uuid,text,jsonb,integer,integer) from public,anon,authenticated;
grant execute on function public.globeplay_issue_daily(uuid,date,jsonb) to service_role;
grant execute on function public.globeplay_read_daily(uuid,uuid) to service_role;
grant execute on function public.globeplay_commit_daily(uuid,uuid,integer,uuid,text,jsonb,integer,integer) to service_role;
commit;

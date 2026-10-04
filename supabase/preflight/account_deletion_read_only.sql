-- Administrator-only metadata/aggregate review. No user IDs, emails, tokens or
-- passwords are returned. Run the whole file in the existing shared project.
-- This does not install the gate or authorize a destructive acceptance test.
begin;
set transaction read only;
set local statement_timeout = '10s';

select
  to_regclass('auth.users') is not null as auth_users_present,
  to_regclass('public.globeplay_quizzes') is not null as modern_quizzes_present,
  to_regprocedure('globeplay_private.lock_progress_writes()') is not null as progress_gate_helper_present,
  to_regprocedure('globeplay_private.lock_account_deletion()') is not null as deletion_gate_function_present;

-- Follow direct AND indirect FK dependencies; every edge must cascade for the
-- entire path to be a cascading deletion path. Unknown/non-cascading paths need
-- private review, not automatic deletion or a change to an existing constraint.
with recursive dependencies as (
  select 'auth.users'::regclass::oid as table_oid,
    array['auth.users'::regclass::oid] as path,
    0 as depth, true as cascades_from_auth, null::oid as constraint_oid
  union all
  select fk.conrelid, d.path || fk.conrelid, d.depth + 1,
    d.cascades_from_auth and fk.confdeltype = 'c', fk.oid
  from dependencies d
  join pg_constraint fk on fk.contype = 'f' and fk.confrelid = d.table_oid
  where not fk.conrelid = any(d.path) and d.depth < 8
)
select ns.nspname as schema_name, child.relname as table_name,
  fk.conname as constraint_name, d.depth,
  case fk.confdeltype when 'c' then 'CASCADE' when 'a' then 'NO ACTION'
    when 'r' then 'RESTRICT' when 'n' then 'SET NULL' when 'd' then 'SET DEFAULT' end as delete_action,
  d.cascades_from_auth,
  d.depth = 8 as review_depth_limit
from dependencies d
join pg_class child on child.oid = d.table_oid
join pg_namespace ns on ns.oid = child.relnamespace
join pg_constraint fk on fk.oid = d.constraint_oid
order by d.depth, ns.nspname, child.relname, fk.conname;

select t.tgname as trigger_name, t.tgenabled as enabled_state,
  case when (t.tgtype::int & 2) <> 0 then 'BEFORE' else 'AFTER' end as timing,
  case when (t.tgtype::int & 1) <> 0 then 'ROW' else 'STATEMENT' end as trigger_level,
  n.nspname as function_schema, p.proname as function_name,
  p.prosecdef as security_definer
from pg_trigger t join pg_proc p on p.oid = t.tgfoid
join pg_namespace n on n.oid = p.pronamespace
where t.tgrelid = 'auth.users'::regclass and not t.tgisinternal
  and (t.tgtype::int & 8) <> 0
order by t.tgname;

select
  coalesce(has_function_privilege('anon', to_regprocedure('globeplay_private.lock_account_deletion()'), 'EXECUTE'), false) as anon_can_execute_deletion_gate,
  coalesce(has_function_privilege('authenticated', to_regprocedure('globeplay_private.lock_account_deletion()'), 'EXECUTE'), false) as authenticated_can_execute_deletion_gate;

-- Supabase can refuse Auth deletion while that user owns Storage objects.
-- Support both current owner_id and older owner fields without returning either.
-- This is a project-wide aggregate, not evidence about any particular account.
select count(*) as storage_objects,
  count(*) filter (where coalesce(to_jsonb(o)->>'owner_id', to_jsonb(o)->>'owner', '') <> '') as owned_storage_objects
from storage.objects o;

rollback;

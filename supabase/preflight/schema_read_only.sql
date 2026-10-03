-- Run in the intended project's SQL Editor as an administrator, BEFORE migrations.
-- Metadata only: no credentials, quiz payloads, emails or account IDs are returned.
-- This script does NOT deploy, approve, import, create objects or mutate data.
begin transaction read only;
set local statement_timeout = '15s';
set local lock_timeout = '3s';

select 'READ ONLY PREFLIGHT; verify the dashboard project name/URL separately' as scope,
  current_setting('transaction_read_only') as read_only,
  current_setting('server_version') as postgres_version;

-- Must exist: auth.users, auth.uid(), anon and authenticated. Nothing is created.
select to_regclass('auth.users') is not null as auth_users_present,
  to_regprocedure('auth.uid()') is not null as auth_uid_present,
  exists(select 1 from pg_roles where rolname='anon') as anon_role_present,
  exists(select 1 from pg_roles where rolname='authenticated') as authenticated_role_present;

-- Any existing globeplay_* object/schema needs manual review; do not blindly rerun.
select n.nspname as schema_name,c.relname as object_name,c.relkind,c.relrowsecurity
from pg_class c join pg_namespace n on n.oid=c.relnamespace
where (n.nspname='public' and (c.relname like 'globeplay\_%' escape '\' or c.relname in ('quiz_sessions','country_discoveries','profiles','user_stats')))
  or n.nspname='globeplay_private'
order by 1,2;
select nspname as existing_private_schema from pg_namespace where nspname='globeplay_private';
select n.nspname as schema_name,p.proname as function_name,
  pg_get_function_identity_arguments(p.oid) as arguments,p.prosecdef as security_definer,p.proconfig
from pg_proc p join pg_namespace n on n.oid=p.pronamespace
where n.nspname='globeplay_private' or (n.nspname='public' and p.proname like 'globeplay\_%' escape '\')
order by 1,2;

-- Compare types, nullability and generated/default columns against bridge INSERTs.
select table_name,column_name,data_type,udt_name,is_nullable,column_default,is_generated
from information_schema.columns
where table_schema='public' and table_name in ('quiz_sessions','country_discoveries')
order by table_name,ordinal_position;
-- Bridge requires quiz_sessions(id) and country_discoveries(user_id,country_code)
-- to have non-partial unique constraints/indexes; inspect actual definitions.
select c.relname as table_name,i.indisunique,i.indisvalid,
  pg_get_indexdef(i.indexrelid) as index_definition
from pg_index i join pg_class c on c.oid=i.indrelid join pg_namespace n on n.oid=c.relnamespace
where n.nspname='public' and c.relname in ('quiz_sessions','country_discoveries')
order by 1,4;
select c.relname as table_name,k.conname,k.contype,pg_get_constraintdef(k.oid) as constraint_definition
from pg_constraint k join pg_class c on c.oid=k.conrelid join pg_namespace n on n.oid=c.relnamespace
where n.nspname='public' and c.relname in ('quiz_sessions','country_discoveries')
order by 1,2;

-- Existing triggers/policies can affect bridge writes. Do not change them here.
select n.nspname as schema_name,c.relname as table_name,t.tgname as trigger_name,t.tgenabled,
  fn.nspname as function_schema,p.proname as function_name
from pg_trigger t join pg_class c on c.oid=t.tgrelid join pg_namespace n on n.oid=c.relnamespace
join pg_proc p on p.oid=t.tgfoid join pg_namespace fn on fn.oid=p.pronamespace
where not t.tgisinternal and ((n.nspname='public' and c.relname in ('quiz_sessions','country_discoveries','profiles','user_stats')) or (n.nspname='auth' and c.relname='users'))
order by 1,2,3;
select tablename,policyname,roles,cmd,qual,with_check from pg_policies
where schemaname='public' and tablename in ('quiz_sessions','country_discoveries','profiles','user_stats')
order by 1,2;
select table_name,grantee,privilege_type from information_schema.role_table_grants
where table_schema='public' and table_name in ('quiz_sessions','country_discoveries')
  and grantee in ('anon','authenticated','PUBLIC') order by 1,2,3;

rollback;

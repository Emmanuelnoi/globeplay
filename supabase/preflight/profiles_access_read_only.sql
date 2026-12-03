-- Administrator SQL Editor. Metadata only; does not select profile values.
begin transaction read only;
set local statement_timeout = '15s';

select relrowsecurity as rls_enabled
from pg_class where oid = 'public.profiles'::regclass;

select policyname, roles, cmd, qual, with_check from pg_policies
where schemaname = 'public' and tablename = 'profiles' order by policyname;

select role_name,
  has_table_privilege(role_name, 'public.profiles', 'SELECT') as can_select,
  has_table_privilege(role_name, 'public.profiles', 'INSERT') as can_insert,
  has_table_privilege(role_name, 'public.profiles', 'UPDATE') as can_update,
  has_table_privilege(role_name, 'public.profiles', 'DELETE') as can_delete,
  has_table_privilege(role_name, 'public.profiles', 'TRUNCATE') as can_truncate,
  has_table_privilege(role_name, 'public.profiles', 'REFERENCES') as can_reference,
  has_table_privilege(role_name, 'public.profiles', 'TRIGGER') as can_trigger
from (values ('anon'), ('authenticated')) as roles(role_name);

select grantee, column_name, privilege_type
from information_schema.column_privileges
where table_schema = 'public' and table_name = 'profiles'
  and grantee in ('PUBLIC', 'anon', 'authenticated')
order by grantee, column_name, privilege_type;

-- Views can execute with their owner's permissions; inspect reloptions and grants.
select distinct n.nspname as view_schema, c.relname as view_name,
  c.relkind, c.reloptions, pg_get_userbyid(c.relowner) as owner,
  has_table_privilege('anon', c.oid, 'SELECT') as anon_select,
  has_table_privilege('authenticated', c.oid, 'SELECT') as authenticated_select
from pg_depend d
join pg_rewrite r on r.oid = d.objid
join pg_class c on c.oid = r.ev_class
join pg_namespace n on n.oid = c.relnamespace
where d.refobjid = 'public.profiles'::regclass and c.relkind in ('v', 'm');

-- Heuristic inventory only: dynamic SQL and indirect calls need separate review.
-- Function bodies are deliberately not returned, as they can contain literals.
select n.nspname as function_schema, p.proname as function_name,
  pg_get_function_identity_arguments(p.oid) as arguments,
  p.prosecdef as security_definer,
  has_function_privilege('anon', p.oid, 'EXECUTE') as anon_execute,
  has_function_privilege('authenticated', p.oid, 'EXECUTE') as authenticated_execute
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname not in ('pg_catalog', 'information_schema')
  and p.prosrc ilike '%profiles%'
order by 1, 2, 3;

rollback;

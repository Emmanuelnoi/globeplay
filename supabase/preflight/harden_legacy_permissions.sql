-- MUTATING: apply only after explicit deployment approval in the reviewed project.
-- Scope: these TWO legacy progress tables only. No data/schema/policy changes.
-- Keeps Angular's signed-in CRUD and service_role/admin grants intact.
begin;
set local lock_timeout = '5s';
set local statement_timeout = '30s';

do $$ begin
  if exists (
    select 1 from unnest(array['public.quiz_sessions','public.country_discoveries']) name
    where to_regclass(name) is null
  ) or (select count(*) from pg_class c join pg_namespace n on n.oid=c.relnamespace
    where n.nspname='public' and c.relname in ('quiz_sessions','country_discoveries')
      and c.relkind='r' and c.relrowsecurity) <> 2 then
    raise exception 'Expected legacy tables with enabled RLS; permissions unchanged';
  end if;
end $$;

revoke all privileges on table public.quiz_sessions, public.country_discoveries from public, anon;
-- Reset table grants then allowlist CRUD (also removes version-specific extras,
-- e.g. MAINTAIN on newer PostgreSQL versions).
revoke all privileges on table public.quiz_sessions, public.country_discoveries from authenticated;
grant select, insert, update, delete on table public.quiz_sessions, public.country_discoveries to authenticated;

-- Effective permissions include inherited role grants. Fail/rollback rather than
-- silently claiming protection if another role still supplies dangerous access.
do $$ declare t text; p text; privileges text[] := array['SELECT','INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER']; begin
  if current_setting('server_version_num')::integer >= 170000 then
    privileges := array_append(privileges,'MAINTAIN');
  end if;
  foreach t in array array['public.quiz_sessions','public.country_discoveries'] loop
    foreach p in array privileges loop
      if has_table_privilege('anon',t,p) then
        raise exception 'Anonymous access remains through inherited grants; review roles';
      end if;
      if has_table_privilege('authenticated',t,p) is distinct from
        (p in ('SELECT','INSERT','UPDATE','DELETE')) then
        raise exception 'Unexpected authenticated effective permissions; review roles';
      end if;
    end loop;
    foreach p in array array['SELECT','INSERT','UPDATE','REFERENCES'] loop
      if has_any_column_privilege('anon',t,p) or
        (p='REFERENCES' and has_any_column_privilege('authenticated',t,p)) then
        raise exception 'Unexpected column-level access remains; review column grants';
      end if;
    end loop;
  end loop;
end $$;

select c.relname as table_name, r.role_name, p.privilege,
  has_table_privilege(r.role_name,c.oid,p.privilege) as allowed
from pg_class c join pg_namespace n on n.oid=c.relnamespace
cross join (values ('anon'),('authenticated')) r(role_name)
cross join (values ('SELECT'),('INSERT'),('UPDATE'),('DELETE'),('TRUNCATE'),('REFERENCES'),('TRIGGER')) p(privilege)
where n.nspname='public' and c.relname in ('quiz_sessions','country_discoveries')
order by 1,2,3;
commit;

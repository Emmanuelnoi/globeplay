-- Profiles are private account records. Public display fields need a separate API.
-- Replaces ALL policies on this table, including legacy current_user_id() rules.
-- Review live views/RPCs separately: owner-executed interfaces can bypass RLS.
begin;
set local lock_timeout = '3s';
set local statement_timeout = '15s';

alter table public.profiles enable row level security;

do $$
declare
  existing_policy record;
  profile_column record;
begin
  for existing_policy in
    select policyname from pg_policies
    where schemaname = 'public' and tablename = 'profiles'
  loop
    execute format('drop policy %I on public.profiles', existing_policy.policyname);
  end loop;

  -- Table revocations do not remove separately granted column privileges.
  for profile_column in
    select attname from pg_attribute
    where attrelid = 'public.profiles'::regclass
      and attnum > 0 and not attisdropped
  loop
    execute format(
      'revoke all privileges (%I) on table public.profiles from public, anon, authenticated',
      profile_column.attname
    );
  end loop;
end;
$$;

revoke all privileges on table public.profiles from public, anon, authenticated;
grant select, insert, update on table public.profiles to authenticated;

create policy "Profiles owner select" on public.profiles
  for select to authenticated using ((select auth.uid()) = id);
create policy "Profiles owner insert" on public.profiles
  for insert to authenticated with check ((select auth.uid()) = id);
create policy "Profiles owner update" on public.profiles
  for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

commit;

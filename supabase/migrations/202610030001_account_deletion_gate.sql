-- Apply only after reviewing shared-account deletion policy and auth.users triggers.
-- No user/data deletion occurs during installation. Existing bridge controls the gate.
begin;
create function globeplay_private.lock_account_deletion()
returns trigger language plpgsql security definer set search_path = pg_catalog as $$
begin
  -- BEFORE STATEMENT runs before Auth takes user row locks or FK cascades.
  perform globeplay_private.lock_progress_writes();
  return null;
end;
$$;
revoke all on function globeplay_private.lock_account_deletion() from public, anon, authenticated;
create trigger globeplay_account_deletion_gate
before delete on auth.users for each statement
execute function globeplay_private.lock_account_deletion();
commit;

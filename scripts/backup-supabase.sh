#!/usr/bin/env bash
# Read-only remote export. Run in YOUR Terminal, never through an agent password prompt.
set +x
set -euo pipefail
umask 077

for backup_tool in supabase docker node shasum; do
  command -v "$backup_tool" >/dev/null || { printf 'Missing tool: %s\n' "$backup_tool"; exit 1; }
done
if ! docker info >/dev/null 2>&1; then
  printf 'Open Docker Desktop, wait until it is running, then retry.\n'
  exit 1
fi
if [[ ! -t 0 ]]; then
  printf 'Run this interactively in your own Terminal; do not send credentials through chat.\n'
  exit 1
fi

printf 'Pause quiz/exploration writes in both apps until this export finishes.\n'
printf 'From Supabase Connect > Session pooler, copy HOST and USERNAME separately.\n'
read -r -p 'Database host (no URL or password): ' backup_host
read -r -p 'Database username (usually postgres.PROJECTREF): ' backup_user
if [[ ! "$backup_host" =~ ^[a-zA-Z0-9.-]+$ ]] || [[ ! "$backup_user" =~ ^postgres(\.[a-z0-9]+)?$ ]]; then
  printf 'Invalid host/username. Do not paste a password or full connection string.\n'
  exit 1
fi
case "$backup_host" in
  *.pooler.supabase.com|db.*.supabase.co) ;;
  *) printf 'Expected the intended Supabase Session pooler or direct host.\n'; exit 1 ;;
esac
printf 'Target: %s at %s:5432/postgres. Verify it matches your dashboard project.\n' "$backup_user" "$backup_host"
read -r -p 'Type EXPORT to confirm this target and the write pause: ' backup_confirmation
[[ "$backup_confirmation" == EXPORT ]] || exit 1

backup_repo_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd -P)"
backup_root="${GLOBEPLAY_BACKUP_ROOT:-$(node -p "require('node:os').homedir() + '/GlobePlay-Backups'")}"
[[ "$backup_root" == /* ]] || { printf 'Backup directory must be absolute.\n'; exit 1; }
mkdir -p "$backup_root"
backup_root="$(cd "$backup_root" && pwd -P)"
case "$backup_root" in
  "$backup_repo_root"|"$backup_repo_root"/*) printf 'Backups must stay outside the project.\n'; exit 1 ;;
esac
if git -C "$backup_root" rev-parse --is-inside-work-tree >/dev/null 2>&1; then
  printf 'Backups must stay outside all Git worktrees.\n'
  exit 1
fi
backup_dir="$(mktemp -d "$backup_root/export-$(date -u +%Y%m%dT%H%M%SZ)-XXXXXX")"
printf 'Private backup directory: %s\n' "$backup_dir"

read -r -s -p 'Existing database password (hidden; not your publishable key): ' backup_password
printf '\n'
[[ -n "$backup_password" ]] || { printf 'No password entered; nothing exported.\n'; exit 1; }
# Password is passed via environment, never the command line or a saved credential file.
export PGPASSWORD="$backup_password"
export SUPABASE_DB_PASSWORD="$backup_password"
unset backup_password
trap 'unset PGPASSWORD SUPABASE_DB_PASSWORD' EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
backup_url="postgresql://${backup_user}@${backup_host}:5432/postgres?sslmode=require"

backup_dump() {
  local backup_name="$1"
  shift
  printf 'Exporting %s...\n' "$backup_name"
  # Isolate CLI config discovery from the application's .env.local parser.
  if ! (cd "$backup_dir" && supabase db dump --workdir "$backup_dir" --db-url "$backup_url" --file "$backup_dir/$backup_name" "$@") >>"$backup_dir/export-private.log" 2>&1; then
    printf 'Export failed. Keep the private log local; do not paste it unredacted.\n'
    printf 'Partial export is NOT a backup. No migration was run.\n'
    exit 1
  fi
}

# Explicit db-url avoids linking/login-role creation; no push/reset/restore commands.
backup_dump roles.sql --role-only --keep-comments
backup_dump schema.sql --keep-comments
backup_dump data.sql --data-only --use-copy --exclude storage.buckets_vectors --exclude storage.vector_indexes
# Default schema dumps omit managed auth DDL. Preserve its existing custom trigger
# context separately for review, NOT for blind execution against an existing project.
backup_dump auth_schema_reference.sql --schema auth --keep-comments
unset PGPASSWORD SUPABASE_DB_PASSWORD

[[ -s "$backup_dir/schema.sql" && -s "$backup_dir/data.sql" && -s "$backup_dir/auth_schema_reference.sql" ]] || {
  printf 'Required export file is empty. Treat this backup as incomplete.\n'; exit 1;
}
(cd "$backup_dir" && shasum -a 256 roles.sql schema.sql data.sql auth_schema_reference.sql > SHA256SUMS)
printf 'Export finished: %s\n' "$backup_dir"
printf 'This is a sensitive database export, not a verified restore. Keep it private and outside Git.\n'
printf 'Database export does not include Storage file bytes or dashboard/provider settings.\n'
printf 'Share only the directory path for verification, never file contents or credentials.\n'
printf 'No live schema/data changes, migrations, password reset, or restore were performed.\n'

# Free-plan backup before deployment

The CLI is installed locally. Start Docker Desktop first, then run from the project root in **your own Terminal**:

```sh
bash scripts/backup-supabase.sh
```

In Supabase **Connect → Session pooler**, find the host and username; enter them separately when prompted. The script uses port 5432 and the `postgres` database. Confirm the intended project and pause writes from both apps during export. Enter the existing database password at the hidden prompt—not a publishable/service key. Do not paste a password or complete credential-bearing URL into chat, shell history or `.env.local`. If you forgot the password, stop; do not reset it without checking other database consumers.

The script uses an explicit database URL with environment-only password authentication, not CLI linking/login-role creation. It exports roles, application schema, data (including account records), and an additional auth-schema reference for the existing custom signup trigger. Dumps can contain private account data and credential hashes; the directory is private and outside Git, defaulting to `GlobePlay-Backups` in your user directory. Private logs must not be shared unredacted. Each attempt uses a new directory, so existing backups are not overwritten.

A failed/partial export is not a backup. Successful export and checksums are **not** restore verification: share only the resulting directory path, then verify files, preserved quiz/discovery/account counts and a restore in an isolated environment before approving deployment. Never restore directly into the live project as a test. The auth-schema reference includes managed objects and needs review/extraction of custom changes, not blind replay.

Keep an additional private/encrypted recovery copy somewhere independent of this Mac. This database export does not capture Storage file bytes, dashboard settings or provider secrets. Back up those separately if used. No migrations, live data changes, password resets or deployment are performed by this script.

References: [Supabase backup/restore](https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore), [Free-plan backup guidance](https://supabase.com/docs/guides/platform/backups).

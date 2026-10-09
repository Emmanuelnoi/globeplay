# Hosted API acceptance tests

Deployment/import checks have passed from SQL Editor: 36 quizzes, 58 discoveries, 239 countries, no imported-detail/journal mismatches, hardened permissions, six RLS tables, four enabled legacy triggers, one enabled outgoing trigger and enabled bridge. Actual JWT isolation and overlapping hosted writes are separate gates.

Execution result: the full hosted runner passed with two dedicated empty test accounts. The synthetic fixtures described below remain; do not rerun on these now-populated accounts. Normal application uploads remain disabled. The deployment counts above describe original history before these fixtures.

## Dedicated accounts (required for write tests)

Use two new, dedicated email/password test accounts in the same Supabase project's Authentication > Users dashboard. Do not use either existing personal account or copy real history into these accounts. Create/confirm them through Supabase Auth, not direct SQL inserts into `auth.users`; the runner does not create accounts or request an admin/service-role key. If using signup instead, complete email confirmation before testing. Keep their passwords private.

Privately enter the following in the already-created, ignored `.env.hosted-tests.local` (permissions 600):

```dotenv
HOSTED_TEST_CONFIRM=EMPTY_TEST_ACCOUNTS_ONLY
HOSTED_TEST_A_EMAIL=your-first-test-account
HOSTED_TEST_A_PASSWORD="your-first-test-password"
HOSTED_TEST_A_USER_ID=its-uuid-from-authentication-users
HOSTED_TEST_B_EMAIL=your-second-test-account
HOSTED_TEST_B_PASSWORD="your-second-test-password"
HOSTED_TEST_B_USER_ID=its-uuid-from-authentication-users
```

Choose passwords compatible with quoted dotenv values; do not paste passwords, access/refresh tokens or populated env files into chat. Project URL/publishable key are loaded from `.env.local`. Do not put these private credentials in `NEXT_PUBLIC_*` variables. No database password is needed.

## Run

With both apps still unused and normal Next.js uploads disabled, from the repo root:

```sh
node scripts/test-hosted-progress.mjs --anonymous-only
node scripts/test-hosted-progress.mjs
```

The first command checks anonymous API permissions only. The full command verifies actual signed-in user IDs, refuses any account with existing progress (or exposed cross-account history), then writes synthetic records only as those authenticated test accounts. Sessions stay in memory; raw API errors and private rows are not printed. Do not rerun the full command on populated test accounts or bypass its empty-account guard.

Coverage: anonymous reads/RPCs; A/B owner isolation on modern and legacy tables; blocked cross-account writes; native/practice quiz projection; immutable delivery-key conflict; exact quiz/event retries; overlapping legacy/modern API requests in both submission orders; preservation of rich quiz snapshots and exact discovery counts. These requests exercise legacy API operations, not the Angular browser UI. HTTP submission order cannot force a particular database lock schedule; deterministic lock-wait testing is covered separately by `scripts/test-bridge-concurrency.mjs` against local PostgreSQL.

On success, fixtures remain in the two test accounts: A has one native quiz mirrored into Angular plus one country with two native events/three total interactions; B has one practice quiz (modern-only). This increases hosted totals intentionally but does not change the original users' history. Record the output; do not enable app uploads automatically. Hosted-schema types, account-bound adoption/retry/UI integration, recovery/account deletion and Angular UI smoke tests remain separate work.

On failure, stop, share only the safe stage/PASS/FAIL output and review. There is no automatic retry or cleanup. Removing these accounts/fixtures requires a separately approved, exact-owner cleanup; never truncate progress tables or delete original users. The runner refuses service-role keys and cannot clean up protected modern tables directly.

References: [Supabase user management](https://supabase.com/docs/guides/auth/managing-user-data), [password sign-in](https://supabase.com/docs/reference/javascript/auth-signinwithpassword).

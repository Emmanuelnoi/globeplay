# Sprint 6 — local account UX and Device Passport

- Account code loads on demand; identity is revalidated through `getUser`, stale verification responses are ignored, and subscriptions are cleaned up. Provider errors are mapped to safe copy, passwords are cleared, and closing Account restores trigger focus.
- Auth events immediately clear prior identity while verification runs. Account-keyed panels discard stale feedback/settings. Local sync status and account-specific preference are available; neither grants upload permission nor adopts guest history. Uploads remain paused.
- Sign-in, sign-up, Google PKCE handoff, neutral email recovery, confirmed password updates, auth display-name edits and browser-scoped sign-out are implemented. Sign-out does not erase local progress.
- Profile/password POSTs require same-origin requests, bounded validated bodies and a freshly verified request-scoped user matching the form identity. A stale form cannot write to a different account after a tab switches sessions. This is not a substitute for database RLS tests.
- Device Passport reads one validated, committed IndexedDB snapshot. Statistics derive from canonical completed sessions, not aggregate cache rows; practice is excluded. Historical bird unlocks remain archived with their original meaning. This read model does not award new achievements or upload data.

## Remaining Sprint 6 gates

The deployed independent modern schema, generated hosted types, protected read-only endpoint, optional Angular bridge and passing local/hosted API isolation and concurrency tests are covered in [cloud progress](./CLOUD_PROGRESS.md). Account-bound adoption/retry/UI integration, Angular browser UI checks, new achievement awards and approved account export/deletion policy remain incomplete. Expedition stamps and daily history require their later sprint contracts. Do not mark Sprint 6 complete or enable automatic uploads yet.

Live recovery/provider verification still needs callback allowlisting, email confirmation/recovery setup and Google provider configuration. The current configuration accepts hosted HTTPS endpoints only; without credentials, account actions remain unavailable. The configured provider accepts the public key and enables email auth; Google is disabled. The owner deployed the reviewed schema and bridge; dedicated-account hosted tests verified actual email/password sessions and progress API isolation, not browser recovery or Google sign-in.

References: [Supabase SSR](https://supabase.com/docs/guides/auth/server-side/creating-a-client), [password recovery](https://supabase.com/docs/reference/javascript/auth-resetpasswordforemail).

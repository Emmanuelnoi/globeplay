# Sprint 6 — local account UX and Device Passport

- Account code loads on demand; identity is revalidated through `getUser`, stale verification responses are ignored, and subscriptions are cleaned up. Provider errors are mapped to safe copy, passwords are cleared, and closing Account restores trigger focus.
- Auth events immediately clear prior identity while verification runs. Account-keyed panels discard stale feedback/settings. Explicit unchecked future-upload consent and individual quiz selection replace the old interest preference; sign-in alone never adopts history.
- Sign-in, sign-up, Google PKCE handoff, neutral email recovery, confirmed password updates, auth display-name edits and browser-scoped sign-out are implemented. Sign-out does not erase local progress.
- Profile/password POSTs require same-origin requests, bounded validated bodies and a freshly verified request-scoped user matching the form identity. A stale form cannot write to a different account after a tab switches sessions. This is not a substitute for database RLS tests.
- Device Passport reads validated, committed IndexedDB records. Statistics derive from canonical completed sessions, not aggregate cache rows; practice is excluded. Fourteen geography achievements derive transactionally with durable, explicitly acknowledged unlock notices; historical bird unlocks remain separately archived. Account Passport uses only the verified owner's snapshot, labels imported unknown detail and never folds guest totals into cloud totals.
- Three dismissible guest prompts appear after the first quiz, ten countries and Passport entry. They never block play, select records or start uploads. Account export is explicit and distinct from device backup.

## Remaining Sprint 6 gates

Implementation covers account-bound adoption/gameplay/retry UI, safe recovery, source-separated Passport, achievements and private export. The deployed independent schema and API isolation/concurrency evidence are covered in [cloud progress](./CLOUD_PROGRESS.md). Shared-account deletion scope is approved but remains disabled pending reviewed Auth-gate deployment, private server configuration and acceptance; see [data controls](./ACCOUNT_DATA_CONTROLS.md). Angular browser UI checks remain separate from passing bridge API tests. Expedition stamps and daily history correctly await later sprint contracts. Sprint 7 has not started; these deployment/acceptance gates are not claimed complete.

Live recovery/provider verification still needs callback allowlisting, email confirmation/recovery setup and Google provider configuration. The current configuration accepts hosted HTTPS endpoints only; without credentials, account actions remain unavailable. The configured provider accepts the public key and enables email auth; Google is disabled. The owner deployed the reviewed schema and bridge; dedicated-account hosted tests verified actual email/password sessions and progress API isolation, not browser recovery or Google sign-in.

References: [Supabase SSR](https://supabase.com/docs/guides/auth/server-side/creating-a-client), [password recovery](https://supabase.com/docs/reference/javascript/auth-resetpasswordforemail).

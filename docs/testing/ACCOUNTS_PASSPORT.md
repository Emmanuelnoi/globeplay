# Sprint 6 — local account UX and Device Passport

- Account code loads on demand; identity is revalidated through `getUser`, stale verification responses are ignored, and subscriptions are cleaned up. Provider errors are mapped to safe copy, passwords are cleared, and closing Account restores trigger focus.
- Sign-in, sign-up, Google PKCE handoff, neutral email recovery, confirmed password updates, auth display-name edits and browser-scoped sign-out are implemented. Sign-out does not erase local progress.
- Profile/password POSTs require same-origin requests, bounded validated bodies and a freshly verified request-scoped user matching the form identity. A stale form cannot write to a different account after a tab switches sessions. This is not a substitute for database RLS tests.
- Device Passport reads one validated, committed IndexedDB snapshot. Statistics derive from canonical completed sessions, not aggregate cache rows; practice is excluded. Historical bird unlocks remain archived with their original meaning. This read model does not award new achievements or upload data.

## Remaining Sprint 6 gates

Cloud migrations/generated types, scoped repositories, merge/adoption/retry, two-user RLS tests, new achievement awards and approved account export/deletion policy are not complete. Expedition stamps and daily history require their later sprint contracts. Do not mark Sprint 6 complete or enable cloud progress writes on the strength of mocked auth tests.

Live verification needs a hosted development Supabase project, callback allowlisting, email confirmation/recovery setup and Google provider configuration. The current configuration accepts hosted HTTPS endpoints only. This checkout has no `.env.local`; account actions remain unavailable by default. No project or production schema has been provisioned or modified.

References: [Supabase SSR](https://supabase.com/docs/guides/auth/server-side/creating-a-client), [password recovery](https://supabase.com/docs/reference/javascript/auth-resetpasswordforemail).

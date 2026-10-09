# Sprint 6 — authentication foundation

- Optional hosted Supabase publishable configuration; no anonymous-play dependency on auth. Only the explicitly disabled-by-default account-deletion route can use a private server admin key; browser progress uses the public key and RLS.
- Lazy PKCE browser client, request-scoped SSR clients, Next 16 Proxy refresh with verified claims and cookie/cache-header propagation. Protected operations must independently verify identity; Proxy is not authorization.
- Callback exchanges one code, uses a fixed same-origin destination, suppresses provider details, and never forwards tokens/query parameters to the workspace. Auth/API navigations bypass the offline worker.
- Account forms, recovery UX and source-separated Passport are covered in [account UX](./ACCOUNTS_PASSPORT.md). Cloud repositories/RLS and explicit consent are implemented. No local progress is uploaded merely by auth.

Tests mock the auth provider for refresh, cookie forwarding, unavailable auth, callback rejection and safe redirects. Live provider sign-in/session tests require configured Supabase credentials and the exact `/auth/callback` URL in its redirect allowlist; mocked tests do not establish RLS isolation.

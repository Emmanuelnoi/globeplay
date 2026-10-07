# Sprint 9 release acceptance

## Browser matrix foundation (2026-10-07)

- Pull requests targeting `main` or a Sprint branch run the existing Chromium, mobile Chromium, and cross-browser storage checks. Sprint 8 PR #24 is stacked on the Sprint 7 branch and has its CI checks enabled.
- A separate weekly and manually dispatched GitHub Actions workflow runs the complete E2E suite on desktop Chromium, mobile Chromium, Firefox, WebKit, and iPhone WebKit. The release-only browser projects are selected with `GLOBEPLAY_RELEASE_MATRIX=1`; ordinary PR runs do not expand to them.
- Local configuration check discovered 71 tests per full browser project. The full Daily and Rankings specs each passed in Firefox, WebKit, and iPhone WebKit (12/12 each), including first Daily use while network requests are blocked and Rankings offline snapshots. Playwright WebKit reports an internal error when its device-level offline mode is used for dynamic imports, so the WebKit Daily test blocks network requests while preserving service-worker cache responses. Real Safari offline hard reload remains a manual release gate. The complete scheduled matrix has not run yet; release acceptance requires its results and triage of any browser-specific failures.
- Manual local command: `GLOBEPLAY_RELEASE_MATRIX=1 pnpm exec playwright test --project=firefox --project=webkit --project=iphone-webkit`. GitHub release runs also include both Chromium projects.

## Remaining release gates

- Complete the full browser matrix and WCAG 2.2 AA manual assistive-technology, zoom, and forced-colors sessions.
- Approve visual baselines and compare performance, memory, and load results with the Sprint 0 device-tier baseline.
- Review hosted Supabase permissions, RLS, concurrency and abuse cases before enabling ranked services. Test account export/deletion and rollback paths.
- Exercise Angular-to-Next service-worker upgrades, rehearse canary and rollback operations, and obtain product, accessibility, security, privacy, and operations approvals.

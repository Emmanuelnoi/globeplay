# GlobePlay

GlobePlay is a local-first geography learning product built with Next.js and
React, with a persistent Three.js globe, accessible country search, and
shareable country comparisons. The workspace follows the locked dark-blue
Nocturne design system.

## Requirements

- Node.js 22
- pnpm 10

## Run locally

```bash
pnpm install
pnpm dev
```

Open <http://localhost:3000>.

## Verify the environment

```bash
pnpm typecheck
pnpm lint
pnpm test:run
pnpm build
pnpm e2e
```

## Delivery workflow

- `main` is the protected production branch.
- Work happens on short-lived `feat/`, `fix/`, `chore/`, or `docs/` branches.
- Pull requests must pass the GitHub Actions quality and browser smoke jobs
  before merge.
- GitHub Actions deploys pull requests to Vercel Preview and `main` to Vercel
  Production after CI succeeds. Vercel Git auto-deployments are disabled to
  prevent duplicate deployments.

See [CONTRIBUTING.md](./CONTRIBUTING.md) for the complete workflow.
Deployment operations are documented in the
[Vercel CI/CD runbook](./docs/deployment/VERCEL_CI_CD.md).

## What was carried forward

- Reusable runtime assets are in `public/`.
- Framework-neutral country data is in `src/data/`.
- The approved design specification is in `.ulpi/design/`.
- Product and rebuild planning documents are in `docs/`.
- The Angular source is preserved for reference in `legacy-reference/` and is
  excluded from the Next.js build and lint checks.
- Legacy Supabase scripts are preserved in `supabase/legacy/`.

## Sprint 1 foundation

- Server-rendered App Router shell with a persistent React workspace.
- Responsive desktop navigation rail and mobile bottom navigation.
- URL-backed mode state with browser back/forward restoration.
- Locked Nocturne Orbital Console tokens, self-hosted fonts, Radix primitives, and
  Lucide icons.
- Accessible live regions, skip navigation, error/offline/not-found states, and
  current-behavior privacy/terms notices that still require legal approval.
- Security headers and a CSP baseline; privacy-safe observability adapters are
  disabled until separately opted in; no analytics provider is installed.
- Vitest component contracts plus Playwright desktop/mobile and axe smoke tests.

## Globe and country interaction

- Imperative `GlobeEngine` owns rendering, demand scheduling, geography loading,
  context recovery, and disposal; React owns serializable UI intent.
- Country search, facts, and comparisons work without WebGL. A shared canonical
  catalog normalizes geography identities and search aliases.
- Compare up to five countries, sort nullable indicators, and share URL state:
  `/?compare=FR,JP&country=FR&sort=population&direction=desc`.
- Comparison changes reuse outline buffers and pooled markers, not the canvas.
  Discovery hooks deduplicate canonical IDs; IndexedDB atomically persists first
  discoveries and their local outbox. Dock tools provide offline downloads,
  read-only progress export, and storage diagnostics. Cloud delivery requires
  separate account consent.
- Packaged country indicators are not live data. Missing values display
  “Not available,” never zero.

The picking benchmark and decision are documented in
[ADR 0002](./docs/decisions/adr-0002-country-picking.md).

## Quiz Arcade

- Four quiz formats with explicit answers, globe selection, explanations and
  missed-only practice. The globe stays mounted across modes and questions.
- IndexedDB journals support paused reload recovery; completion atomically saves
  history, statistics and a stable local outbox operation. Practice does not
  inflate normal game statistics. Cloud delivery requires explicit account consent.
- See [quiz review and recovery](./docs/testing/QUIZ_REVIEW_RECOVERY.md) for the
  checkpoint policy and reliability tests.

## Accounts and cloud progress (Sprint 6)

Optional Supabase SSR auth and account controls support sign-in, sign-up,
Google handoff, password recovery and browser-scoped sign-out. Device Passport
summarizes committed local progress; Account Passport keeps cloud history separate.
Signing in never uploads device history: review individual quizzes and explicitly
enable future progress sync. Pausing retains pending records. Accounts require
development configuration. The independent modern database model and optional
Angular compatibility bridge are deployed and hosted API tests passed.
Shared-account deletion scope is approved for both apps; the implementation stays
disabled pending reviewed deployment and acceptance. Live Google/recovery setup
remains an operator acceptance gate. See
[cloud progress and deployment gates](./docs/testing/CLOUD_PROGRESS.md) and
[setup and remaining security gates](./docs/testing/ACCOUNTS_PASSPORT.md).

## Daily Challenge and Rankings (Sprint 8)

- Daily World Challenge reuses the expedition dock: three deterministic stages
  per UTC date, versioned content, refresh-safe hints/feedback, personal bests and
  non-punitive history. Local/offline learning remains the default.
- Result text and image-card downloads are explicit, aggregate-only and
  spoiler-safe. Achievement notices stay queued until explicitly dismissed.
- Optional ranked Daily and medium/ten-question quizzes are server-issued, with
  database timing, revision checks and idempotent request receipts. Local,
  imported and legacy histories never become ranked proof.
- Rankings provide mode/UTC-period filters, shared ties, your own rank and a
  dated public-only offline cache. Public names are generated Explorer aliases,
  not emails or profile names.
- Competitive APIs are **disabled by default**. Additive SQL proposals are
  prepared, not deployed; do not enable flags before approving the deployment
  and hosted security checks. See [Sprint 8 acceptance](./docs/testing/SPRINT8_ACCEPTANCE.md)
  and the [diagnostics event map](./docs/testing/SPRINT8_EVENT_MAP.md).

## Release status (Sprint 9)

The release browser matrix, accessibility, security, performance, service-worker
upgrade and rollback checks are tracked in
[Sprint 9 acceptance](./docs/testing/SPRINT9_RELEASE_ACCEPTANCE.md). A passing
build or pull request is not production sign-off; hosted and human review gates
remain explicit.

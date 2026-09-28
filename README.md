# GlobePlay

GlobePlay is a local-first geography learning product built with Next.js and
React. Sprint 1 delivers the secure, accessible workspace and design-system
foundation that the persistent Three.js globe engine will join in Sprint 2.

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
  explicitly non-production legal placeholders.
- Security headers and a CSP baseline; privacy-safe observability adapters are
  disabled until configured.
- Vitest component contracts plus Playwright desktop/mobile and axe smoke tests.

The CSS-rendered globe is intentionally a placeholder. Rendering, lifecycle,
context recovery, and no-WebGL behavior belong to Sprint 2 and must stay behind
the framework-neutral `GlobeEngine` boundary defined in the master plan.

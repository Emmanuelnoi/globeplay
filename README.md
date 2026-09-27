# GlobePlay

Clean Next.js/React foundation for the next version of the 3D global dashboard.
This repository is setup-only: feature work from the product sprint has not
started.

## Requirements

- Node.js 20.9 or newer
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
pnpm build
```

## Delivery workflow

- `main` is the protected production branch.
- Work happens on short-lived `feat/`, `fix/`, `chore/`, or `docs/` branches.
- Pull requests must pass the GitHub Actions `Quality checks` job before merge.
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

## Project boundary

Only the environment and a minimal branded placeholder are implemented. Follow
the approved planning documents when feature development begins.

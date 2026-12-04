# Contributing to GlobePlay

GlobePlay uses a lightweight trunk-based workflow. `main` is the production
branch and must remain deployable.

## Branch workflow

1. Update local `main` from `origin/main`.
2. Create a short-lived branch from `main`.
3. Make one focused change and run the local quality checks.
4. Push the branch and open a pull request into `main`.
5. Review the GitHub CI result and the GitHub Actions Vercel preview.
6. Squash-merge after required checks pass, then delete the branch.

Use a descriptive branch name with one of these prefixes:

- `feat/` for product functionality
- `fix/` for defects
- `chore/` for tooling, dependencies, and maintenance
- `docs/` for documentation-only work

Do not create a long-lived `develop` branch. Short-lived branches and preview
deployments keep `main` as the single source of truth.

## Local quality gate

Run this before opening a pull request:

```bash
pnpm format:check
pnpm typecheck
pnpm lint
pnpm test:run
NEXT_PUBLIC_GLOBEPLAY_PROTOTYPES=1 pnpm build
NEXT_PUBLIC_GLOBEPLAY_PROTOTYPES=1 pnpm e2e
```

The flag includes the unfinished games in the build under test. Without it, as
in production, they are hidden and their specs are skipped.

GitHub Actions repeats the same checks. A pull request should not merge while
the `Quality checks` or `Browser and accessibility smoke tests` job is failing.

## Vercel environments

- `main` is the Vercel production branch.
- Pull requests from branches in this repository deploy to Vercel Preview after
  the quality job passes.
- Pushes to `main` deploy to Vercel Production after the quality job passes.
- Review the generated preview URL before merging UI or behavior changes.
- Store secrets in Vercel Environment Variables, never in repository files.
- Scope production-only values to Production and use separate Preview values
  when external services require isolation.
- GitHub Actions requires the repository secrets `VERCEL_TOKEN`,
  `VERCEL_ORG_ID`, and `VERCEL_PROJECT_ID`.
- The repository variable `VERCEL_DEPLOYMENTS_ENABLED` must be `true` after
  those secrets are configured.
- Vercel Git auto-deployments are disabled in `vercel.json` to prevent duplicate
  deployments; GitHub Actions is the only deployment path.

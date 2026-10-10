# Vercel CI/CD runbook

GlobePlay builds and deploys through GitHub Actions. Vercel's automatic Git
deployments are disabled in `vercel.json` so each commit produces only one
deployment.

## Deployment flow

- A pull request into `main` or a `feat/sprint-*` integration branch runs the
  quality and browser checks.
- An internal pull request deploys to Vercel Preview after quality checks pass.
- A push to `main` deploys to Vercel Production after quality checks pass.
- Pull requests from forks do not receive deployment secrets and are not
  deployed.
- The separately scheduled or manually dispatched release browser workflow runs
  the full Chromium, mobile Chromium, Firefox, desktop WebKit and iPhone WebKit
  suites. A green pull-request smoke run does not replace this release gate.

The deployment URL is attached to the corresponding GitHub environment in the
workflow run.

Before building, each deployment job verifies that the configured token can
read the configured project under the configured team. This produces a clear
authentication or ownership error without printing credential values.

## Required GitHub configuration

The Actions secrets below must exist in the repository:

- `VERCEL_TOKEN`
- `VERCEL_ORG_ID`
- `VERCEL_PROJECT_ID`

The repository variable `VERCEL_DEPLOYMENTS_ENABLED` controls both deployment
jobs. Set it to `false` before rotating credentials or investigating a release
incident. CI continues to run while deployments are disabled.

Never place secret values in source files, workflow files, pull requests, or
issue comments.

## Rollback

For an application regression, revert the responsible pull request. The revert
runs the same quality gate and creates a new Production deployment containing
the last known-good code.

For an urgent hosting rollback, restore the previous Production deployment in
the Vercel dashboard, then follow with a Git revert so `main` and Production do
not remain out of sync.

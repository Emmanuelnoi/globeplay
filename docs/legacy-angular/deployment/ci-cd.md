# CI/CD Pipeline

GitHub Actions workflows, deployment automation, and quality gates.

---

## Table of Contents

1. [Pipeline Overview](#pipeline-overview)
2. [GitHub Actions Workflow](#github-actions-workflow)
3. [Health Checks](#health-checks)
4. [Rollback Procedures](#rollback-procedures)

---

## Pipeline Overview

```
┌──────────────────────────────────────────────────────────┐
│ GitHub Actions CI/CD Pipeline (6 Jobs)                  │
├──────────────────────────────────────────────────────────┤
│ 1. Code Quality                                          │
│    ├─ ESLint:          BLOCKING (0 errors)              │
│    └─ TypeScript:      BLOCKING (0 errors)              │
├──────────────────────────────────────────────────────────┤
│ 2. Unit Tests                                            │
│    ├─ Blocking:        BLOCKING (487 tests, 100%)       │
│    └─ All w/ Coverage: NON-BLOCKING (604 tests)         │
├──────────────────────────────────────────────────────────┤
│ 3. Build Production                                      │
│    └─ ng build:        BLOCKING (407kB gzipped)         │
├──────────────────────────────────────────────────────────┤
│ 4. Security Audit                                        │
│    ├─ Critical:        BLOCKING (0 CVEs)                │
│    ├─ High:            WARNING (3 dev-deps)             │
│    └─ Moderate:        MONITORING                       │
├──────────────────────────────────────────────────────────┤
│ 5. E2E Tests                                             │
│    └─ Playwright:      BLOCKING                         │
├──────────────────────────────────────────────────────────┤
│ 6. Deploy                                                │
│    └─ Netlify:         AUTO-DEPLOY                      │
└──────────────────────────────────────────────────────────┘
```

---

## GitHub Actions Workflow

### Deploy Workflow

```yaml
# .github/workflows/deploy-netlify.yml
name: Deploy to Netlify

on:
  push:
    branches: [main]
  pull_request:
    branches: [main]

jobs:
  deploy:
    runs-on: ubuntu-latest

    steps:
      - uses: actions/checkout@v4

      - name: Setup Node.js
        uses: actions/setup-node@v4
        with:
          node-version: "20"

      - name: Setup pnpm
        uses: pnpm/action-setup@v2
        with:
          version: 9

      - name: Install dependencies
        run: pnpm install --frozen-lockfile

      - name: Run tests
        run: pnpm test

      - name: Build
        run: pnpm run build
        env:
          VITE_SUPABASE_URL: ${{ secrets.VITE_SUPABASE_URL }}
          VITE_SUPABASE_ANON_KEY: ${{ secrets.VITE_SUPABASE_ANON_KEY }}

      - name: Deploy to Netlify
        uses: netlify/actions/cli@master
        env:
          NETLIFY_AUTH_TOKEN: ${{ secrets.NETLIFY_AUTH_TOKEN }}
          NETLIFY_SITE_ID: ${{ secrets.NETLIFY_SITE_ID }}
        with:
          args: deploy --prod --dir=dist/global-dashboard/browser
```

### Required GitHub Secrets

Add to: Repository Settings → Secrets and variables → Actions

```
NETLIFY_AUTH_TOKEN     # From https://app.netlify.com/user/applications
NETLIFY_SITE_ID        # From Site settings → General
VITE_SUPABASE_URL      # From Supabase dashboard
VITE_SUPABASE_ANON_KEY # From Supabase dashboard
```

---

## Health Checks

### Automated Health Check

```bash
# Simple health check
curl -f https://www.globeplay.world || exit 1

# Detailed health check
HTTP_CODE=$(curl -s -o /dev/null -w "%{http_code}" https://www.globeplay.world)
RESPONSE_TIME=$(curl -s -o /dev/null -w "%{time_total}" https://www.globeplay.world)

if [ $HTTP_CODE -ne 200 ]; then
  echo "Health check failed: HTTP $HTTP_CODE"
  exit 1
fi

if (( $(echo "$RESPONSE_TIME > 5" | bc -l) )); then
  echo "Slow response time: ${RESPONSE_TIME}s"
fi

echo "Health check passed: HTTP $HTTP_CODE, ${RESPONSE_TIME}s"
```

### Health Check Workflow

```yaml
health-check:
  needs: deploy
  runs-on: ubuntu-latest

  steps:
    - name: Wait for deployment
      run: sleep 30

    - name: Check site health
      run: |
        HTTP_CODE=$(curl -s -o /dev/null -w "%{http_code}" https://www.globeplay.world)
        if [ $HTTP_CODE -ne 200 ]; then
          echo "Health check failed with status code: $HTTP_CODE"
          exit 1
        fi
        echo "Health check passed: $HTTP_CODE"
```

### Manual Health Check

**Checklist:**

- [ ] Site loads (no blank page)
- [ ] 3D globe renders
- [ ] Country search works
- [ ] Quiz can be started
- [ ] Authentication works
- [ ] No console errors

---

## Rollback Procedures

### Netlify Rollback

**Option 1: Dashboard**

1. Go to Deploys tab
2. Find previous successful deploy
3. Click "Publish deploy"

**Option 2: CLI**

```bash
netlify deploy --alias=rollback-$(date +%Y%m%d)
```

### Vercel Rollback

**Option 1: Dashboard**

1. Go to Deployments
2. Find previous deployment
3. Click "Promote to Production"

**Option 2: CLI**

```bash
vercel rollback
```

### Git Rollback

**Revert last commit:**

```bash
git revert HEAD
git push origin main
```

**Reset to previous commit:**

```bash
git reset --hard HEAD~1
git push --force origin main  # Use with caution
```

---

## Troubleshooting

### Build Fails: "pnpm: command not found"

```yaml
- name: Setup pnpm
  uses: pnpm/action-setup@v2
  with:
    version: 9
```

### Build Fails: "Cannot find module"

```bash
pnpm install --frozen-lockfile
```

### Blank Page After Deployment

1. Check browser console for errors
2. Verify environment variables in dashboard
3. Check build logs for errors
4. Verify output directory: `dist/global-dashboard/browser`

---

**Related:** [Environments](./environments.md) | [Platforms](./platforms.md)

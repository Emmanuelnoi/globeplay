# Environment Configuration

Environment variables, build configuration, and deployment platforms.

---

## Table of Contents

1. [Deployment Platforms](#deployment-platforms)
2. [Environment Variables](#environment-variables)
3. [Build-Time Injection](#build-time-injection)

---

## Deployment Platforms

| Platform    | Environment | URL                         | Auto-Deploy       |
| ----------- | ----------- | --------------------------- | ----------------- |
| **Netlify** | Production  | https://www.globeplay.world | Yes (main branch) |
| **Vercel**  | Preview     | https://www.globeplay.world | Yes (main branch) |
| **Local**   | Development | http://localhost:4200       | Manual            |

### Deployment Flow

```mermaid
graph LR
    A[Push to GitHub] --> B{Branch?}
    B -->|main| C[Production Deploy]
    B -->|other| D[Preview Deploy]

    C --> E[Build]
    E --> F[Run Tests]
    F --> G{Tests Pass?}
    G -->|Yes| H[Deploy to Netlify]
    G -->|No| I[Fail Build]

    H --> J[Health Check]
    J --> K{Healthy?}
    K -->|Yes| L[Deploy Complete]
    K -->|No| M[Rollback]
```

---

## Environment Variables

### Required Variables

```bash
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key-here
```

### Optional Variables

```bash
VITE_SENTRY_DSN=https://xxx@sentry.io/xxx  # Error tracking
VITE_GA_TRACKING_ID=GA-XXXXXXX            # Google Analytics
```

### Setting Variables by Platform

**Netlify:**

```
Site settings → Environment variables
```

**Vercel:**

```
Project Settings → Environment Variables
```

**Local Development:**

```bash
# Copy template
cp .env.example .env.local

# Edit with your values
nano .env.local
```

---

## Build-Time Injection

### How It Works

**Development (`pnpm start`):**

```bash
# 1. Reads .env.local file
node scripts/inject-env-dev.mjs

# 2. Generates src/environments/environment.ts
export const environment = {
  production: false,
  supabaseUrl: 'https://xxx.supabase.co',
  supabaseAnonKey: 'xxx'
};

# 3. Runs dev server
ng serve
```

**Production (`pnpm run build`):**

```bash
# 1. Reads process.env (from hosting platform)
node scripts/inject-env.mjs

# 2. Generates src/environments/environment.prod.ts
export const environment = {
  production: true,
  supabaseUrl: process.env.VITE_SUPABASE_URL,
  supabaseAnonKey: process.env.VITE_SUPABASE_ANON_KEY
};

# 3. Builds app
ng build
```

### Key Points

- Environment variables injected at **build time**
- Never committed to Git (`.env.local` in `.gitignore`)
- Different values per environment (dev, staging, prod)

---

**Related:** [CI/CD](./ci-cd.md) | [Platforms](./platforms.md)

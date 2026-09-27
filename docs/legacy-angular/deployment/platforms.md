# Deployment Platforms

Netlify and Vercel configuration and deployment guides.

---

## Table of Contents

1. [Netlify Deployment](#netlify-deployment)
2. [Vercel Deployment](#vercel-deployment)

---

## Netlify Deployment

### Initial Setup

**1. Create Netlify Site:**

```bash
# Option A: Netlify Dashboard
1. Go to https://app.netlify.com
2. Click "Add new site" → "Import an existing project"
3. Connect to GitHub
4. Select repository: 3d-global-dashboard
5. Configure build settings (see below)

# Option B: Netlify CLI
netlify init
```

**2. Build Settings:**

```
Base directory: (empty)
Build command: pnpm run build
Publish directory: dist/global-dashboard/browser
```

**3. Environment Variables:**

```
Go to: Site settings → Environment variables
Add:
  VITE_SUPABASE_URL = https://xxx.supabase.co
  VITE_SUPABASE_ANON_KEY = eyJxxx...
```

### Configuration File

**`netlify.toml`:**

```toml
[build]
  command = "pnpm run build"
  publish = "dist/global-dashboard/browser"

[build.environment]
  NODE_VERSION = "20"
  NPM_FLAGS = "--version"  # Verify pnpm used

[[headers]]
  for = "/*"
  [headers.values]
    X-Frame-Options = "DENY"
    X-Content-Type-Options = "nosniff"
    X-XSS-Protection = "1; mode=block"
    Referrer-Policy = "strict-origin-when-cross-origin"
    Content-Security-Policy = '''
      default-src 'self';
      script-src 'self' 'unsafe-inline' 'unsafe-eval' https://www.googletagmanager.com;
      style-src 'self' 'unsafe-inline';
      img-src 'self' data: https: blob:;
      connect-src 'self' https://*.supabase.co https://api.gbif.org https://api.worldbank.org;
      worker-src 'self' blob:;
      frame-ancestors 'none';
    '''

[[redirects]]
  from = "/*"
  to = "/index.html"
  status = 200
```

### Manual Deployment

```bash
# Install Netlify CLI
npm install -g netlify-cli

# Login
netlify login

# Deploy (draft)
netlify deploy

# Deploy to production
netlify deploy --prod
```

---

## Vercel Deployment

### Initial Setup

**1. Create Vercel Project:**

```bash
# Option A: Vercel Dashboard
1. Go to https://vercel.com/dashboard
2. Click "Add New..." → "Project"
3. Import from GitHub
4. Select repository
5. Configure project (see below)

# Option B: Vercel CLI
npm i -g vercel
vercel login
vercel link
```

**2. Project Settings:**

```
Framework Preset: Angular
Root Directory: ./
Build Command: pnpm run build
Output Directory: dist/global-dashboard/browser
Install Command: pnpm install --frozen-lockfile
```

**3. Environment Variables:**

```
Go to: Project Settings → Environment Variables
Add:
  VITE_SUPABASE_URL (Production)
  VITE_SUPABASE_ANON_KEY (Production)
```

### Configuration File

**`vercel.json`:**

```json
{
  "buildCommand": "pnpm run build",
  "outputDirectory": "dist/global-dashboard/browser",
  "installCommand": "pnpm install --frozen-lockfile",
  "framework": "angular",
  "rewrites": [
    {
      "source": "/(.*)",
      "destination": "/index.html"
    }
  ],
  "headers": [
    {
      "source": "/(.*)",
      "headers": [
        {
          "key": "X-Frame-Options",
          "value": "DENY"
        },
        {
          "key": "X-Content-Type-Options",
          "value": "nosniff"
        }
      ]
    }
  ]
}
```

### Manual Deployment

```bash
# Deploy to preview
vercel

# Deploy to production
vercel --prod
```

---

**Related:** [Environments](./environments.md) | [CI/CD](./ci-cd.md)

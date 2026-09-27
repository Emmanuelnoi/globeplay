# Development Setup

Prerequisites, installation, and initial configuration for the 3D Global Dashboard.

---

## Table of Contents

1. [Prerequisites](#prerequisites)
2. [Initial Setup](#initial-setup)
3. [Environment Variables](#environment-variables)
4. [Verify Setup](#verify-setup)

---

## Prerequisites

### Required Software

| Software    | Version | Purpose            |
| ----------- | ------- | ------------------ |
| **Node.js** | 20.0.0+ | JavaScript runtime |
| **pnpm**    | 9.0.0+  | Package manager    |
| **Git**     | Latest  | Version control    |

### Optional but Recommended

| Software            | Purpose                               |
| ------------------- | ------------------------------------- |
| **VS Code**         | IDE with Angular/TypeScript support   |
| **Chrome DevTools** | Debugging and performance profiling   |
| **Supabase CLI**    | Local database development (optional) |

### Check Versions

```bash
# Node.js
node --version  # Should be v20.0.0 or higher

# pnpm
pnpm --version  # Should be 9.0.0 or higher

# Git
git --version   # Latest is fine
```

---

## Initial Setup

### 1. Clone Repository

```bash
# Clone the repository
git clone https://github.com/yourusername/3d-global-dashboard.git
cd 3d-global-dashboard

# Or use SSH
git clone git@github.com:yourusername/3d-global-dashboard.git
cd 3d-global-dashboard
```

### 2. Install Dependencies

```bash
# Install pnpm globally (if not already installed)
npm install -g pnpm

# Install project dependencies
pnpm install
```

**Expected output:**

```
Packages: +2450
Progress: resolved 2450, reused 2450, downloaded 0, added 2450, done
Done in 15.2s
```

### 3. Start Development Server

```bash
pnpm start
```

**Expected output:**

```
✔ Built successfully
➜  Local:   http://localhost:4200/
➜  Network: http://192.168.1.100:4200/
```

---

## Environment Variables

### Create `.env.local` file

```bash
# Copy template
cp .env.example .env.local

# Edit with your values
nano .env.local
```

### Required Variables

```env
# Supabase (Required for cloud sync features)
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key-here

# Optional services
VITE_SENTRY_DSN=your-sentry-dsn  # Error tracking (optional)
VITE_GA_TRACKING_ID=GA-XXXXXXX  # Google Analytics (optional)
```

### Get Supabase Credentials

1. Go to https://supabase.com/dashboard
2. Create a new project (or use existing)
3. Go to Settings → API
4. Copy "Project URL" and "anon public" key

### Optional: Seed Demo Leaderboard Data

If you want the leaderboard to look populated before real users sign in:

1. In Supabase Dashboard, create Auth users for:
   - `atlas@example.com`
   - `nova@example.com`
   - `orion@example.com`
   - `terra@example.com`
   - `luna@example.com`
   - `zenith@example.com`
2. Open the SQL Editor.
3. Run [`supabase-leaderboard-seed.sql`](/Users/noigh/Documents/Personal%20Project/dashboard/3d-global-dashboard/supabase-leaderboard-seed.sql).

This seed script:

- Creates `leaderboard_entries` if it is missing
- Adds the unique index used by the app's leaderboard upsert
- Seeds `global`, `weekly`, and `monthly` leaderboard rows
- Upserts matching `profiles` rows for the demo users

---

## Verify Setup

**Open browser:** http://localhost:4200

**Expected result:**

- 3D globe loads
- Country search works
- Quiz can be started
- No console errors

---

## Common Setup Issues

### Issue: `pnpm: command not found`

```bash
npm install -g pnpm
```

### Issue: Port 4200 already in use

```bash
# Kill process on port 4200
lsof -ti:4200 | xargs kill -9

# Or use different port
ng serve --port 4300
```

### Issue: WebGL not supported

- Enable WebGL in browser settings
- Update graphics drivers
- Try different browser (Chrome recommended)

### Issue: Tests fail with "Cannot find module"

```bash
# Clear node_modules and reinstall
rm -rf node_modules pnpm-lock.yaml
pnpm install
```

### Issue: Supabase connection error

1. Check `.env.local` has correct values
2. Restart dev server after changing env vars
3. Verify Supabase project is active

---

**Related:** [Workflow](./workflow.md) | [Conventions](./conventions.md)

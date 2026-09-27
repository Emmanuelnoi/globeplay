# Vercel Deployment Setup Guide

This guide will help you deploy the 3D Global Dashboard to Vercel with CI/CD via GitHub Actions.

## 📋 Prerequisites

- GitHub repository with the project
- Vercel account (sign up at https://vercel.com)
- Project already configured for pnpm and Angular 20
- **IMPORTANT:** Environment variables are automatically injected at build time via `scripts/inject-env.mjs`

---

## 🚀 Step 1: Create Vercel Project

### Option A: Via Vercel Dashboard (Recommended)

1. **Go to Vercel Dashboard:**
   - Visit https://vercel.com/dashboard
   - Click "Add New..." → "Project"

2. **Import Git Repository:**
   - Click "Import Git Repository"
   - Select your GitHub repository: `globe-dashboard`
   - Click "Import"

3. **Configure Project Settings:**

   **Framework Preset:** Angular

   **Root Directory:** `./` (leave as default)

   **Build Command:**

   ```bash
   pnpm run build
   ```

   **Output Directory:**

   ```
   dist/global-dashboard/browser
   ```

   **Install Command:**

   ```bash
   pnpm install --frozen-lockfile
   ```

4. **Environment Variables (Important!):**

   Click "Environment Variables" and add:

   ```
   VITE_SUPABASE_URL=https://your-project.supabase.co
   VITE_SUPABASE_ANON_KEY=your_anon_key_here
   VITE_SENTRY_DSN=your_sentry_dsn (optional)
   VITE_GA_TRACKING_ID=your_ga_id (optional)
   ```

   **How it works:**
   - The build script (`pnpm run build`) automatically runs `scripts/inject-env.mjs`
   - This script reads environment variables from `process.env` (Vercel dashboard)
   - It generates `src/environments/environment.prod.ts` with actual values
   - Variables are hardcoded into the production bundle at build time

   **Get Supabase credentials:**
   - Go to https://supabase.com/dashboard
   - Select your project → Settings → API
   - Copy "Project URL" and "anon public" key

5. **Deploy:**
   - Click "Deploy"
   - Wait for the first deployment to complete (may take 2-3 minutes)

---

## 🔐 Step 2: Set Up GitHub Actions Secrets

For automated deployments via GitHub Actions, add these secrets to your repository:

1. **Go to GitHub Repository Settings:**
   - Navigate to: `Settings` → `Secrets and variables` → `Actions`
   - Click "New repository secret"

2. **Get Vercel Token:**
   - Go to https://vercel.com/account/tokens
   - Click "Create Token"
   - Name it: "GitHub Actions"
   - Select scope: "Full Account"
   - Copy the token

3. **Get Vercel Project IDs:**

   Run this in your terminal after installing Vercel CLI:

   ```bash
   npm i -g vercel
   vercel login
   vercel link
   ```

   This creates a `.vercel/project.json` file with your IDs.

   Or get them from Vercel Dashboard:
   - Project Settings → General
   - Copy "Project ID" and "Team/Org ID"

4. **Add GitHub Secrets:**

   Add these 3 secrets:

   | Secret Name         | Value             | Where to find                              |
   | ------------------- | ----------------- | ------------------------------------------ |
   | `VERCEL_TOKEN`      | Your Vercel token | https://vercel.com/account/tokens          |
   | `VERCEL_ORG_ID`     | Your team/org ID  | `.vercel/project.json` or Project Settings |
   | `VERCEL_PROJECT_ID` | Your project ID   | `.vercel/project.json` or Project Settings |

---

## ⚙️ Step 3: Configure Vercel Project Settings

### Recommended Settings:

1. **Build & Development Settings:**
   - Node.js Version: `20.x`
   - Package Manager: `pnpm`
   - Framework: `Angular`

2. **Root Directory:** `./` (default)

3. **Ignored Build Step:**
   Leave empty (we want all branches to deploy)

4. **Environment Variables:**
   Ensure all variables are set for:
   - Production
   - Preview (optional, for PR previews)
   - Development (optional)

---

## 🔄 Step 4: Enable GitHub Integration

1. **In Vercel Dashboard:**
   - Go to Project Settings → Git
   - Ensure "GitHub" is connected

2. **Configure Deployment Settings:**
   - **Production Branch:** `main`
   - **Auto-deploy:** ✅ Enabled
   - **Preview Branches:** All branches (optional)
   - **Comments on PRs:** ✅ Enabled

---

## 📊 Step 5: Verify Deployment

### Manual Deployment Test:

1. Push a commit to `main` branch:

   ```bash
   git add vercel.json .vercelignore .github/workflows/deploy-vercel.yml
   git commit -m "feat(deploy): add Vercel deployment configuration"
   git push origin main
   ```

2. Check GitHub Actions:
   - Go to: `Actions` tab in GitHub
   - Watch the "Deploy to Vercel" workflow
   - Should show: Build → Deploy → Health Check

3. Check Vercel Dashboard:
   - Go to: https://vercel.com/dashboard
   - Click your project
   - See deployment status and logs

### Verify the Deployment:

1. **Check Deployment URL:**
   - Find the URL in Vercel Dashboard or GitHub Actions output
   - Should be: `https://your-project.vercel.app`

2. **Test the Site:**
   - Visit the URL
   - Verify the 3D globe loads
   - Test authentication (sign-in/sign-up)
   - Check browser console for errors

3. **Health Checks:**
   - Main page: Should return 200
   - `/manifest.json`: Should load
   - `/robots.txt`: Should load

---

## 🎯 CI/CD Workflow

### How it Works:

1. **Push to `main`:**
   - GitHub Actions builds the app
   - Deploys to Vercel (production)
   - Runs health checks
   - Comments deployment URL

2. **Open Pull Request:**
   - GitHub Actions builds the app
   - Deploys to Vercel (preview)
   - Comments preview URL on PR
   - No health checks (preview only)

3. **Merge PR:**
   - Automatically deploys to production
   - Runs health checks

---

## 🐛 Troubleshooting

### Build Fails with "pnpm: command not found"

**Solution:** Ensure `PNPM_VERSION` is set in `.github/workflows/deploy-vercel.yml` (line 9)

### Blank Page After Deployment

**Possible causes:**

1. Missing environment variables
2. CSP blocking resources
3. Wrong output directory

**Fix:**

- Check Vercel environment variables are set
- Verify `vercel.json` has correct CSP
- Ensure output directory is `dist/global-dashboard/browser`

### Health Check Fails with 404

**Solution:** Vercel deployment may not be ready yet. The workflow waits 30 seconds, but you may need to increase this.

### Environment Variables Not Working

**Solution:**

- Ensure variables are prefixed with `VITE_`
- Add them in Vercel Dashboard: Project Settings → Environment Variables
- Redeploy the project

---

## 📝 Files Created

This setup added these files to your project:

1. **`vercel.json`** - Vercel configuration
   - Build settings
   - Environment variables
   - Headers and CSP
   - SPA routing

2. **`.vercelignore`** - Files to exclude from deployment
   - node_modules, tests, etc.

3. **`.github/workflows/deploy-vercel.yml`** - CI/CD workflow
   - Build job
   - Deploy job
   - Health check job

4. **`VERCEL_SETUP.md`** - This guide

---

## 🔗 Useful Links

- **Vercel Dashboard:** https://vercel.com/dashboard
- **Vercel Docs:** https://vercel.com/docs
- **Angular on Vercel:** https://vercel.com/docs/frameworks/angular
- **GitHub Actions:** https://github.com/features/actions

---

## ✅ Next Steps

After successful deployment:

1. **Set up custom domain (optional):**
   - Vercel Dashboard → Domains
   - Add your domain
   - Configure DNS

2. **Enable analytics (optional):**
   - Vercel Dashboard → Analytics
   - Enable Web Analytics

3. **Monitor deployments:**
   - Check GitHub Actions for each push
   - Review Vercel deployment logs
   - Set up alerts for failed deployments

---

## 🎉 You're Done!

Your 3D Global Dashboard is now deployed on Vercel with automatic CI/CD! 🚀

Every push to `main` will automatically build and deploy your app.

# GlobePlay

GlobePlay is a local-first geography learning app. Explore a 3D globe, compare countries, practice with quizzes, and follow expeditions through real places. Guest play works without an account, and progress saves in this browser.

[Open GlobePlay](https://globeplay.vercel.app/) · [Run locally](#run-locally) · [Current status](docs/STATUS.md)

![GlobePlay Explore workspace with a 3D globe, country search, and geography layers](docs/geography-layers/desktop-all-layers.png)

## What you can do

| Activity          | How it works                                                                                                                                                               |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Explore**       | Search by country or capital, compare up to five countries, turn on geography layers, and build a custom itinerary. Country facts and comparisons also work without WebGL. |
| **Quiz Arcade**   | Play four quiz formats, read the explanations, and practice missed questions. Saved quiz sessions can resume after a reload.                                               |
| **Journeys**      | Follow guided World Expeditions, unlock Wonders on the globe, or try the three-stage Daily World Challenge.                                                                |
| **Your learning** | See device progress, review eligible quiz mistakes over time, and open the Passport. Review attempts are tracked separately from quiz scores.                              |

Country indicators show their source and observation year when available. Expedition packs use a draft and review workflow before release. [Content governance](docs/CONTENT_GOVERNANCE.md)

### World Missions playtest

**Disaster Response** is the current local prototype. You have five turns to supply three communities after a storm. Use the map and forecast to choose among trucks, boats, and helicopters. Terrain, weather, and cargo capacity shape each delivery, and your attempt resumes from the same browser.

In the checkout with the prototype, start the dev server and choose **Journeys → World Missions → Try Disaster Response**. [Open the local mission](http://localhost:3000/?mode=expeditions&game=disaster) · [Playtest notes](docs/planning/RESUME_WORLD_MISSIONS.md)

## Run locally

Use **Node.js 22** and **pnpm 10.28.2**, as pinned in [package.json](package.json).

```bash
git clone https://github.com/Emmanuelnoi/globeplay.git
cd globeplay
pnpm install --frozen-lockfile
pnpm dev
```

Open <http://localhost:3000>. Guest play works with the default configuration.

For optional Supabase accounts, copy [`.env.example`](.env.example) to `.env.local` and set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. Configure the auth callback for your app origin. Keep populated environment files out of Git. Account progress is separate from device progress, and future cloud sync requires explicit consent. Ranked services and shared-account deletion are off by default. [Account setup](docs/testing/ACCOUNTS_PASSPORT.md) · [Cloud progress](docs/testing/CLOUD_PROGRESS.md)

## Run checks

```bash
pnpm format:check
pnpm typecheck
pnpm lint
pnpm test:run
pnpm expeditions:validate --release --catalog
pnpm build
pnpm exec playwright install chromium firefox webkit
pnpm e2e
```

Playwright starts the production build on port **3100**. On Linux, add `--with-deps` to the browser install command if system dependencies are missing. Set `GLOBEPLAY_RELEASE_MATRIX=1` for the expanded browser suite. [Release acceptance](docs/testing/SPRINT9_RELEASE_ACCEPTANCE.md)

## Project map

GlobePlay uses Next.js App Router, React, TypeScript, and Three.js. React drives the workspace, and the globe engine handles rendering, picking, and context recovery. IndexedDB stores supported learning progress and offline data.

| Path                                                       | What lives there                                                               |
| ---------------------------------------------------------- | ------------------------------------------------------------------------------ |
| [`src/app/`](src/app), [`src/components/`](src/components) | Routes, workspace, and activity UI                                             |
| [`src/lib/globe/`](src/lib/globe), [`src/data/`](src/data) | Globe engine and country catalog                                               |
| [`supabase/`](supabase)                                    | Database migrations, service proposals, and deployment checks                  |
| [`.ulpi/design/`](.ulpi/design)                            | Nocturne design system and feature specs                                       |
| [`docs/`](docs), [`legacy-reference/`](legacy-reference)   | Project status, testing and operations guides, and the archived Angular source |

## Contributing and releases

`main` is the protected production branch. GitHub Actions runs the required quality and browser checks on pull requests. With deployments enabled, Actions sends passing pull requests to Vercel Preview and passing `main` builds to Vercel Production. [Contributing](CONTRIBUTING.md) · [Deployment runbook](docs/deployment/VERCEL_CI_CD.md) · [Remaining release work](docs/STATUS.md)

GlobePlay is available under the [MIT License](LICENSE).

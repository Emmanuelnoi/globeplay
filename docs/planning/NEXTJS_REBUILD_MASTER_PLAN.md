# GlobePlay Next.js + React Rebuild Master Plan

Status: historical rebuild plan; implementation has progressed through Sprint 9. Current feature work is tracked in the [globe concepts handoff](../../.ulpi/design/globe-concepts/README.md), with outstanding release checks in [Sprint 9 acceptance](../testing/SPRINT9_RELEASE_ACCEPTANCE.md).

Audience: product, design, frontend, platform, QA, security  
Delivery model: product-led strangler rebuild with selective parity and explicit quality gates  
Design source: [`.ulpi/design/DESIGN.md`](../../.ulpi/design/DESIGN.md), [`.ulpi/design/nextjs-rebuild.md`](../../.ulpi/design/nextjs-rebuild.md), and [`.ulpi/design/world-expeditions.md`](../../.ulpi/design/world-expeditions.md)

## 1. Executive decision

Build a product-led successor as a Next.js App Router application with a server-rendered outer shell and one long-lived React client workspace containing an imperative Three.js engine. Preserve valuable exploration, comparison, quiz, progress, account, and ranking behavior and all user data, but do not mechanically translate Angular components or services into React.

The globe is the platform. It must mount once and survive switching among Explore & Compare, Quiz Arcade, World Expeditions, and Rankings. Next.js routes handle documents, auth callbacks, and shareable entry state; mode changes inside `/` use an external client store and URL search parameters without destroying the WebGL scene.

Bird Migration is intentionally retired as a product mode. Its reusable rendering ideas, including animated routes, markers, camera tours, timelines, and instanced particles, become engine capabilities for **World Expeditions**. Bird/GBIF data, caches, terminology, and specialized UI are archived rather than ported.

Use raw Three.js behind a framework-neutral `GlobeEngine` adapter for the parity release. Do **not** introduce React Three Fiber in the critical migration path. The current engine already contains material, raycasting, geometry, lifecycle, and renderer utilities; wrapping those behind a stable interface is lower risk than translating them into a declarative scene graph. Re-evaluate R3F only after parity benchmarks demonstrate a benefit.

## 2. Discovery basis and confidence

This plan was derived from:

- all 57 Markdown documents in the repository (18,562 lines), including architecture, data, development, deployment, testing, security/legal, reports, blog posts, and interview narratives;
- current application and library source (178 TypeScript files; approximately 61,848 TS/HTML/SCSS lines under `src/app`);
- package, Angular, TypeScript, service-worker, Vitest, Playwright, Vercel, Docker/nginx, CI, environment, and SQL configuration;
- packaged GeoJSON/TopoJSON, ID-map, textures, flags, legacy migration data, and guided-tour data;
- the checked-in product GIF and current templates/styles;
- verification on 2026-09-26: `pnpm typecheck` passed; full Vitest passed 34 files / 584 tests; blocking Vitest passed 26 files / 491 tests; the Angular development build completed in 28.9s with a 6.22 MB raw initial development bundle and a 436.93 kB lazy globe chunk.

Live localhost browser inspection was requested but blocked by browser security permission. No workaround was used. Sprint 0 therefore includes a mandatory live interaction and visual capture gate.

### Evidence ranking

When sources conflict, use this order:

1. executable source, data, schema, and configuration;
2. passing tests and reproducible runtime behavior;
3. architecture/data/testing documents;
4. implementation reports and changelog;
5. interview/blog/marketing narratives.

## 3. Current product model

### Users and jobs

| User | Primary job | Success signal |
|---|---|---|
| Curious explorer | identify countries and inspect facts | finds a country and understands its key indicators |
| Geography learner | practice recall with immediate feedback | completes a quiz and sees progress |
| Visual learner | understand places through connected spatial stories | completes a globe expedition and can explain its route/theme |
| Short-session player | complete a meaningful challenge in a few minutes | finishes the daily challenge and understands the review |
| Returning learner | retain history and achievements across sessions | local progress survives; signed-in progress syncs |
| Competitive learner | compare performance | sees a trustworthy rank and mode/period context |
| Keyboard/screen-reader user | reach equivalent content and controls | can search, select, compare, and answer without canvas-only input |

### Target product modes

1. Explore & Compare — default; country exploration, search, facts, discoveries, up to five-country comparison, and sourced indicators.
2. Quiz Arcade — four proven quiz modes, difficulty/count options, explanations, review, personal bests, and “practice my misses.”
3. World Expeditions — curated 3–8 stop journeys combining routes, camera travel, geographic stories, and short interactive tasks.
4. Rankings — daily, weekly, all-time, and mode-specific competition, backed by server-authoritative scoring.

Passport is the cross-mode progress surface for stamps, discoveries, quiz mastery, achievements, daily history, and next goals. The Daily World Challenge is a short repeat-engagement loop reachable from the default workspace and Expeditions.

### Core engagement loop

```text
Discover a place
      ↓
Act on it: compare, answer, or complete an expedition stop
      ↓
Receive an explanation and record mastery/discovery
      ↓
Advance Passport progress or a personal best
      ↓
Choose the next meaningful challenge
```

This loop is the product filter. A proposed feature belongs only if it improves geographic understanding, creates a meaningful reason to manipulate the globe, or helps users see their learning progress. Raw animation, generic social engagement, and collectible currency do not qualify by themselves.

### Current technical shape

- Angular 20 standalone application, TypeScript 5.9 strict, Zone.js with event coalescing.
- Empty Angular route table; state-driven shell and overlays.
- Three.js 0.179 runtime with scene, selection, interaction, quiz, legacy migration, tooltip, accessibility, data-loading, performance, and memory services.
- Signals for client state; RxJS/HTTP for asynchronous work.
- IndexedDB databases: `quiz-stats-db`, `country-discoveries-db`, `achievements-db`, `bird-migration-cache`, `gbif-cache`, migration-data cache, and `cache-version-manager`.
- LocalStorage/sessionStorage for recent quiz questions, accessibility preferences, sign-up prompt, error history, and password-recovery state.
- Supabase Auth and tables for profiles, quiz sessions, aggregate stats, migration views, comparisons, discoveries, achievements, and leaderboard entries.
- Angular service worker; Vercel analytics; optional Sentry; Playwright and Vitest.

## 4. Conflict and gap register

These are requirements to resolve, not incidental documentation cleanup.

| ID | Conflict/gap | Verified position | Required decision/action |
|---|---|---|---|
| G-01 | Privacy/terms/security say no accounts or cloud uploads | Auth, Supabase writes, analytics, and sync exist | rewrite legal documents before public cutover; obtain product/legal approval |
| G-02 | Docs describe zoneless Angular | `zone.js` and `provideZoneChangeDetection` are active | describe current system accurately; irrelevant after React migration |
| G-03 | Docs imply pure GPU country picking | current primary path uses optimized raycasting; ID texture infrastructure exists | parity uses raycasting/index; benchmark GPU picking separately |
| G-04 | Quiz described as four and five modes | type includes `explore-learn`; UI exposes four | ship four; treat `explore-learn` as dormant until product decision |
| G-05 | Bird migration described as live GBIF | primary visible flow loads packaged sample JSON | retire the product mode and GBIF dependency; reuse only generic route/tour engine techniques |
| G-06 | Deployment docs mix Vercel, Netlify, Docker, and stale claims | Vercel workflow/config and static container both exist | designate Vercel primary, container fallback; delete stale instructions later |
| G-07 | Main schema lacks later gamification tables | leaderboard seed and code assume additional tables | consolidate into ordered Supabase migrations with generated types |
| G-08 | Seed SQL contains real-looking email addresses | demo data and schema are coupled | replace with synthetic fixtures; never run demo seed in production |
| G-09 | Leaderboard rank can be client-written | RLS allows own insert/update | move score/rank calculation to protected function or server route |
| G-10 | Services access `supabase['supabase']` | encapsulation is bypassed | create typed repositories; private client never leaks |
| G-11 | Latest-wins sync is underspecified | sessions, aggregates, discoveries, achievements merge differently | define idempotent entity-specific merge rules and migration journal |
| G-12 | Accessibility claims exceed verified experience | known canvas and landmark limitations remain | deliver non-canvas alternative, WCAG 2.2 AA audit, real AT testing |
| G-13 | Product name varies | code/repo says 3D Global Dashboard; UI/docs say GlobePlay | use GlobePlay publicly; retain repo/package name internally until cutover |
| G-14 | Current design uses many emojis/colors/radii/glass variants | visible inconsistency in templates/SCSS | apply locked Orbital Field Console design system |
| G-15 | Browser visual review was blocked | checked-in GIF and code were reviewed | capture approved baseline and all mode/state screenshots in Sprint 0 |
| G-16 | CI “blocking” config comments claim 82 excluded/519 remaining | actual run passed 491; full suite passed 584 | correct documentation and make full reliable suite the merge gate |
| G-17 | Current dev startup required Angular cache disable | cache was disabled after an LMDB crash | Next.js toolchain must include clean-start and repeat-start checks |
| G-18 | Initial dev output is heavy | raw dev initial total 6.22 MB | set measured production JS/asset budgets after baseline profiling |
| G-19 | Bird Migration is specialized and weakly connected to the learning loop | route/camera/particle technology is valuable, but GBIF/product scope is costly | retire the mode; reuse generic engine techniques in World Expeditions |
| G-20 | Current progress is split across stats, achievements, discoveries, and profile | users lack one motivating view of learning breadth/mastery | introduce Passport as the unified progress surface |
| G-21 | Product lacks a strong short-session return loop | quizzes are configurable but there is no daily mixed challenge | add Daily World Challenge without punitive streak mechanics |

G-05 is superseded for the new product: do not port the GBIF production path. Keep the legacy code/data available only as migration reference until the new engine layers are verified, then archive it outside the production bundle.

## 5. Requirements baseline

Priority uses Must / Should / Could. “Parity” means the behavior must be demonstrably equivalent before traffic moves.

### Functional requirements

| ID | Requirement | Priority | Acceptance |
|---|---|---|---|
| FR-01 | Persistent globe workspace | Must | switching all four modes does not recreate canvas, renderer, or WebGL context |
| FR-02 | Progressive globe loading | Must | stage names and progress appear; partial/failure states are actionable |
| FR-03 | Globe manipulation | Must | pointer/touch rotate and zoom; keyboard/button alternatives work |
| FR-04 | Country hover/focus/select | Must | normalized country identity and tooltip/facts agree across input methods |
| FR-05 | Search | Must | country name, alias, ISO, and capital queries select/focus results |
| FR-06 | Comparison set | Must | add/remove/clear up to five; synchronized table/globe/URL state |
| FR-07 | Comparison indicators | Must | capital, GDP/capita, HDI, population, life expectancy, happiness with units/missing states |
| FR-08 | Comparison sorting | Must | all current sortable metrics, direction, `aria-sort`, deterministic ties |
| FR-09 | Four quiz modes | Must | find-country, capital-match, flag-id, facts-guess generate valid questions |
| FR-10 | Quiz configuration | Must | easy/medium/hard; 5/10/15/20 questions; validation and start state |
| FR-11 | Quiz state machine | Must | idle → question → evaluating/results → ended; stop/restart supported |
| FR-12 | Quiz scoring | Must | base, time bonus, streak and difficulty multipliers covered by golden tests |
| FR-13 | Quiz history/stats | Must | sessions persist; aggregate totals/mode stats/recent sessions are accurate |
| FR-14 | Expedition library | Must | browse, filter, preview, start, resume, replay, and distinguish offline/content states |
| FR-15 | Expedition runner | Must | versioned 3–8 stop routes, camera focus, five task types, hints, explanations, exit/resume, result |
| FR-16 | Expedition route rendering | Must | completed/active/upcoming legs, markers, optional particles, reduced-motion static alternative |
| FR-17 | Anonymous progress | Must | quiz, discoveries, and achievements survive reload and offline use |
| FR-18 | Auth | Must | sign-up, sign-in, Google, sign-out, password reset/callback |
| FR-19 | Anonymous-to-user migration | Must | idempotent merge with visible status and retry |
| FR-20 | Cloud sync | Must | background queue, pending count, online retry, entity-specific merge, no duplicate sessions |
| FR-21 | Achievements | Must | 14 definitions, progress, unlock notification, local/cloud persistence |
| FR-22 | Leaderboard | Must | global/weekly/monthly and mode filter; own rank; refresh/error/empty states |
| FR-23 | Profile | Must | display name/email, progress summary, sync state, sign out |
| FR-24 | Notifications | Must | accessible info/success/warning/error toasts; durable critical errors |
| FR-25 | Offline | Must | packaged exploration/quiz and saved progress work; pending sync is explicit |
| FR-26 | Shareable workspace state | Should | safe mode/country/expedition/stop/period state restores from URL and browser history |
| FR-27 | Legal/accessibility pages | Must | accurate, server-rendered, linked from account/help surfaces |
| FR-28 | Passport | Must | unify stamps, discoveries, quiz mastery, achievements, daily history, and next goal |
| FR-29 | Daily World Challenge | Must | deterministic UTC-date challenge, anonymous/offline completion, review, personal best/streak |
| FR-30 | Practice my misses | Should | create a valid session from recently incorrect countries/concepts without exposing answers |
| FR-31 | Continue experience | Must | default workspace offers one-click resume of last valid quiz/expedition state |
| FR-32 | Spoiler-safe result card | Should | local export excludes answers and personal data; sharing is explicit |

### Non-functional requirements

| ID | Requirement | Target |
|---|---|---|
| NFR-01 | Accessibility | WCAG 2.2 AA; zero serious/critical axe violations; keyboard and screen-reader acceptance |
| NFR-02 | Browser support | current and previous Chrome/Edge/Firefox/Safari; iOS Safari and Android Chrome |
| NFR-03 | Responsive | 320 CSS px minimum; portrait/tablet/desktop/short-landscape acceptance matrices |
| NFR-04 | WebGL performance | 60 fps target on reference desktop, 30+ fps supported low tier; idle render count near zero |
| NFR-05 | Interaction latency | p75 input-to-visual response <100 ms for UI; country feedback <150 ms after data ready |
| NFR-06 | Startup | define production baseline in Sprint 0; prevent regression >10%; stream shell before globe |
| NFR-07 | Memory | no monotonic growth after 20 mode cycles; context/resources disposed on true unmount |
| NFR-08 | Reliability | context-loss recovery; feature failure isolation; core exploration survives optional-service failure |
| NFR-09 | Offline durability | local writes committed before success UI; schema migrations preserve user data |
| NFR-10 | Security | Supabase RLS verified; no service role in browser; CSP; safe redirects; dependency/SAST checks |
| NFR-11 | Privacy | accurate consent/disclosure for analytics/Sentry/cloud; data deletion/export policy defined |
| NFR-12 | Observability | release/source maps, error IDs, WebGL capability/context events, sync metrics, privacy-safe analytics |
| NFR-13 | Maintainability | domain boundaries; no component >500 LOC without approved rationale; strict TS; generated DB types |
| NFR-14 | Testing | unit/component/contract/E2E/a11y/visual/performance layers; no permanently excluded critical suites |
| NFR-15 | Deployment | preview per PR; immutable assets; staged rollback; database migrations forward-compatible |

## 6. Target architecture

### Technology choices

| Concern | Choice | Rationale |
|---|---|---|
| Framework | Next.js App Router, React, TypeScript strict | server documents/auth boundaries plus client workspace |
| Styling | Tailwind utilities + CSS variables + scoped CSS where graphics need it | fast composition while enforcing locked tokens |
| Accessible primitives | Radix UI via shadcn/ui composition | robust dialogs, popovers, tabs, tooltips, sheets |
| Icons | Lucide React | one consistent family; replaces functional emoji |
| Client domain state | Zustand stores, sliced by domain | direct replacement for signal/service ownership without prop chains |
| Server/remote data | TanStack Query only for client-fetched remote data | caching/retry/invalidation; do not use it for Three state |
| Local persistence | `idb` with explicit repositories and migrations | preserve current DBs/data with low abstraction risk |
| Backend/auth | Supabase with `@supabase/ssr` and generated types | cookie-aware server/client split and existing backend continuity |
| 3D | raw Three.js behind `GlobeEngine` | parity, reuse, explicit lifecycle, no simultaneous paradigm rewrite |
| Validation | Zod at URL, storage, worker, environment, and server boundaries | runtime contracts for untrusted/persisted data |
| Tests | Vitest + React Testing Library + Playwright + axe + visual snapshots | equivalent layers with stronger UI behavior coverage |
| PWA | Serwist or a minimal audited service worker | Next-compatible explicit precache/runtime policies |
| Monitoring | Sentry Next.js + Vercel Analytics behind environment/privacy policy | server/client error visibility and current platform continuity |

Pin exact dependency versions during Sprint 1 after checking current stable releases and compatibility. Do not copy the Angular package versions into the new app.

### Runtime boundary

```text
Next.js server layouts/pages
  ├─ metadata, legal pages, auth callback/reset, initial session
  └─ GlobeWorkspace (client boundary, mounted once)
       ├─ PrimaryNavigation
       ├─ ModeWorkbench
       │    ├─ ComparisonFeature
       │    ├─ QuizFeature
       │    ├─ ExpeditionsFeature
       │    └─ LeaderboardFeature
       ├─ Account/Sync/Notifications
       └─ GlobeStage
            └─ GlobeEngine (imperative, framework-neutral)
                 ├─ SceneController
                 ├─ CountryLayer + InteractionController
                 ├─ RouteLayer
                 ├─ CameraController
                 ├─ RenderScheduler
                 └─ ResourceRegistry
```

React components issue typed commands and subscribe to serializable snapshots. They never hold Three.js objects in Zustand and never mutate the scene directly.

### Suggested repository structure

```text
app/
  (workspace)/page.tsx
  auth/callback/route.ts
  auth/reset-password/page.tsx
  privacy/page.tsx
  terms/page.tsx
  accessibility/page.tsx
features/
  comparison/
  quiz/
  expeditions/
  leaderboard/
  account/
  achievements/
globe/
  engine/
  layers/
  controllers/
  workers/
  adapters/
domain/
  country/
  quiz/
  expeditions/
  progress/
data/
  local/
  supabase/
  sync/
stores/
components/
  ui/
  workspace/
public/
supabase/migrations/
tests/
```

### State ownership

| State | Owner | Persistence |
|---|---|---|
| active mode, panel state | workspace store | safe URL + local preference |
| selected/hovered country IDs | exploration/comparison store | selected set in URL/local; hover ephemeral |
| camera/render objects | GlobeEngine | none |
| quiz state machine | quiz store/domain reducer | active recovery journal; completed session IndexedDB |
| expedition catalog/session | expedition store + content repository | URL + IndexedDB checkpoint/completion |
| daily challenge | challenge domain + progress repository | deterministic content version + IndexedDB/cloud completion |
| passport read model | progress selector/repository | derived locally; synced source entities |
| session/auth | Supabase server/client adapter | secure Supabase cookies/storage |
| stats/discoveries/achievements | local repositories | IndexedDB then sync queue |
| leaderboards | query cache + repository | short remote cache |
| notifications | notification store | ephemeral; critical errors logged |
| accessibility preferences | settings store | localStorage, validated/versioned |

### Render scheduler

Use render-on-demand by default. Request a frame for controls, camera animation, hover/selection, resize, texture/data completion, quiz highlight, expedition route animation, or explicit invalidation. Run a continuous loop only while controls are damping, camera animation is active, route playback/particles are active, or a measured visual effect requires it. Suspend on hidden documents and resume by invalidation.

Cap device pixel ratio by capability tier; record renderer vendor only where privacy policy permits. Handle `webglcontextlost`/`webglcontextrestored`. Keep a static/no-WebGL path with country search, facts, comparison, and non-map quiz answers.

### Workers

Move TopoJSON/GeoJSON parsing, normalization, and expensive route preprocessing to module workers after the fixtures are golden. Transfer typed arrays where possible. Do not move work merely to satisfy an architecture diagram; benchmark the main-thread reduction.

### Expedition content architecture

World Expeditions is a content system, not five hard-coded components. Define and validate a versioned schema with:

- pack identity, title, learning objective, topic, difficulty, estimated duration, locale, content version, source list, and offline asset manifest;
- 3–8 ordered stops with country/location identity, camera target, story text, route leg, and exactly one primary task;
- task registry types: `locate-country`, `multiple-choice`, `order-places`, `compare-insight`, and `route-clue`;
- hints with explicit score cost, explanation, source/date, success condition, and accessible alternative;
- completion rule, scoring version, stamp definition, and prerequisite IDs.

Parse content through Zod before it enters state. Unknown task types or newer incompatible versions fail the individual pack, not the workspace. Pack completion keys include user/anonymous identity, pack ID, and content version. Launch content is reviewed, bundled, and available offline. A future CMS may publish signed manifests, but the runner must not depend on a CMS at launch.

The five launch packs are Wonders of the World, Capital Relay, Border Quest, Climate Lines, and Time Zone Chase. Each needs a subject-matter/content review, source/date metadata, geopolitical naming review, and complete reduced-motion/non-canvas path.

## 7. Data and sync architecture

### Preserve-first migration strategy

The Next.js app initially opens the existing IndexedDB database names and versions. Repository adapters read current records, validate them, and migrate them transactionally to versioned schemas. Do not clear `quiz-stats-db`, `country-discoveries-db`, or `achievements-db` during a cache upgrade.

Before any migration:

1. record schema version and migration status in a journal;
2. read and validate source counts;
3. perform idempotent transaction(s);
4. compare destination counts/checksums;
5. retain old stores for one release unless storage pressure prohibits it;
6. expose export/recovery diagnostics without user secrets.

Legacy Bird Migration cache databases are replaceable cache data, not user progress. Do not ship readers for them in the new product. Remove them only through a named post-cutover cleanup after the new app is stable. If a legacy `bird-watcher` achievement is unlocked, preserve its historical unlock in an archived-achievement section. Replace its active definition with a new stable ID such as `first-expedition`; never silently rewrite the meaning of an earned achievement under the same ID.

### Canonical identity

Create one country catalog keyed by ISO alpha-2, with alpha-3, numeric/Topo ID, display name, official name, aliases, and data-record key. Eliminate duplicated hand-coded alias maps across selection, hover, quiz, and data services. Golden fixtures must cover United States, Mexico, Czechia, both Congos, Koreas, Côte d’Ivoire, Kosovo, territories, and multi-polygon countries.

### Sync rules

| Entity | Identity | Merge rule |
|---|---|---|
| quiz session | stable UUID | append-only; dedupe by ID; completed record immutable except sync metadata |
| user stats | derived version | recompute from canonical sessions; do not blindly latest-win aggregates |
| discovery | user + country code | earliest `firstDiscoveredAt`, latest `lastInteractedAt`, reconcile interaction count with event/version strategy |
| achievement | user + achievement ID | max progress; earliest valid unlock time once threshold met |
| profile | user ID | field-level updated timestamp; user-editable fields only |
| leaderboard | user + type + mode + period | protected server/database computation from accepted sessions |
| expedition completion | identity + pack ID + content version | keep highest valid score, earliest completion, latest attempt; stamp once |
| daily completion | identity + UTC date + challenge version | one canonical completion; retain best valid score/time under server rules |
| comparison history | stable UUID or explicit aggregate key | define retention before enabling cloud write |

Queue items need ID, entity type, operation, local version, created time, attempts, last error, and idempotency key. Retry with bounded exponential backoff and online/auth triggers. A 5-second quiet debounce may remain, but it is batching—not durability.

### Supabase hardening

- Convert `supabase-schema.sql` and later ad hoc SQL into ordered, reversible-enough migrations.
- Generate TypeScript database types in CI and fail on drift.
- Test every RLS policy with authenticated user A, user B, and anonymous roles.
- Public leaderboard reads are allowed; client rank writes are not authoritative.
- Use security-definer functions only with fixed `search_path`, least privilege, and tests.
- Separate synthetic seed data from schema; remove real-looking emails.
- Decide and implement account data export/deletion and retention.

## 8. Security, privacy, and operations

### Threat priorities

1. auth callback/open-redirect and reset-token handling;
2. cross-user data access from incorrect RLS;
3. forged leaderboard scores/ranks;
4. XSS through remote profile, expedition content, or country strings;
5. exposed keys or service credentials;
6. untrusted or oversized remote expedition manifests if remote publishing is later enabled;
7. stale service worker serving incompatible schema/runtime;
8. analytics/error reports containing email, tokens, quiz answers, or precise behavioral trails.

### Required controls

- Strict CSP with nonces/hashes compatible with Next.js/Sentry; no unsafe dynamic script injection.
- `NEXT_PUBLIC_` only for the Supabase URL and anon key; server-only secrets validated separately.
- Secure headers: HSTS in production, `nosniff`, Referrer-Policy, Permissions-Policy, frame ancestors.
- Zod validation and output encoding at all external boundaries.
- Dependency audit and license review in CI.
- Privacy-safe structured logs with environment/release/error ID.
- Feature flags and kill switches for remote content, daily rankings, analytics, tours, and cloud writes.
- Restore-tested database backups and a rollback runbook.

## 9. Testing and quality strategy

### Golden-master inputs

Before rewriting a domain, capture deterministic fixtures from the Angular implementation:

- country normalization and search results;
- comparison sorting and missing-data behavior;
- seeded question generation for every mode/difficulty/count;
- scoring breakdowns, timer thresholds, streaks, and completed session records;
- achievement thresholds;
- sync merge scenarios;
- expedition schema parsing, route grouping, task evaluation, resume checkpoints, scoring, and stamp award;
- daily challenge seed/version, mixed-stage selection, completion, and spoiler-safe result output;
- globe camera presets and selection colors/states.

### Test pyramid

| Layer | Scope | Merge gate |
|---|---|---|
| Domain unit | pure country, quiz, achievement, merge logic | 100% pass; branch thresholds per critical module |
| Repository contract | IndexedDB migrations and Supabase adapters | real fake-indexeddb + local/test Supabase where feasible |
| React component | semantics, states, keyboard, forms | Testing Library; no implementation-detail assertions |
| Engine unit | render scheduler, lifecycle, resource registry | mocked renderer plus deterministic scene assertions |
| E2E | four modes, auth stubs, offline, reload, back/forward | Chromium per PR; cross-browser scheduled/release |
| Accessibility | axe + keyboard + AT scripts | zero serious/critical; manual NVDA/VoiceOver gate |
| Visual | approved mode/state/viewports | reviewed baseline; controlled threshold |
| Performance | startup, interaction, FPS, memory, idle frames | device-tier budgets; regression failure |
| Security | RLS, redirects, headers, dependency/SAST | required before staging/promotion |

Current full Vitest is green (584 tests), but many tests emit expected error logs and the blocking config is stale. The rebuild must use clean failure assertions and a single truthful merge suite.

## 10. Delivery strategy

Use a same-repository parallel application or branch that can run beside Angular. Reuse domain fixtures and static assets deliberately, not by importing Angular code into Next.js. Maintain a capability matrix with one owner and evidence link per behavior: **preserve**, **improve**, **replace**, or **retire**. Bird Migration is marked replace/retire; World Expeditions is a new acceptance track. Traffic cutover happens only after data migration, accessibility, performance, content, and rollback gates pass.

### Team assumption

Plan assumes a cross-functional core of:

- 2 senior frontend engineers (one globe/runtime lead, one product/UI lead);
- 1 full-stack/platform engineer (Supabase, Next server boundaries, CI/ops);
- 1 QA/SDET shared from Sprint 0 onward;
- product designer/product owner at least 0.5 allocation;
- 1 content designer/researcher at least 0.25 allocation for expedition packs and source review;
- accessibility and security review at defined gates.

With one engineer, preserve order but expect roughly 2.5–3× elapsed time. Story points below are relative complexity, not hours.

## 11. Sprint plan

Ten two-week sprints are recommended. No sprint may trade away data preservation, security, or accessibility acceptance to hit a date.

### Sprint 0 — Baseline, product decisions, and safety net (37 points)

Goal: make the existing product measurable and remove ambiguous requirements.

Stories:

- S0-01 (5): run the Angular app with browser permission and capture all modes, panel states, modals, errors, empty states, desktop/tablet/mobile/short-landscape screenshots and interaction recordings.
- S0-02 (5): create the capability matrix mapping FR-01–FR-32 to current evidence, preserve/improve/replace/retire decision, target owner, and status.
- S0-03 (3): approve public name GlobePlay and the Orbital Field Console design lock.
- S0-04 (5): profile production Angular startup, asset waterfall, FPS, idle frames, heap/context behavior on high/mid/low reference devices.
- S0-05 (5): export representative anonymous IndexedDB fixtures and authenticated Supabase fixtures with sensitive values removed.
- S0-06 (3): decide dormant `explore-learn`, timer visibility behavior, data retention/export/deletion, and legacy Bird Migration archive boundary.
- S0-07 (5): consolidate actual Supabase schema inventory and run an RLS/security review.
- S0-08 (3): create ADRs for raw Three.js, state ownership, URL contract, offline strategy, and cutover method.
- S0-09 (3): validate the five expedition pack concepts with a lightweight content prototype and name/terminology review.

Exit criteria:

- approved visual/behavior baselines exist;
- all gap-register product decisions have owners and deadlines;
- performance budgets use measured values;
- recoverable local-data fixtures are stored securely;
- no unknown production table or RLS policy remains;
- World Expeditions has an approved content schema outline, five launch pack briefs, and a content owner.

### Sprint 1 — Next.js foundation and design system (42 points)

Goal: deploy a secure, accessible shell that can host the persistent engine.

Stories:

- S1-01 (5): scaffold current stable Next.js App Router, strict TS, pnpm, lint/format, aliases, environment validation.
- S1-02 (5): implement server layouts, metadata, error/not-found/offline pages, security headers, CSP spike.
- S1-03 (8): implement locked tokens, fonts, shadcn/Radix primitives, Lucide icon wrapper, Storybook or equivalent component harness.
- S1-04 (8): build responsive workspace shell, navigation rail/bottom bar, mode workbench, account slot, status/live regions.
- S1-05 (5): implement Zustand workspace store and validated URL synchronization with back/forward tests.
- S1-06 (5): CI preview deploy, type/lint/unit/a11y checks, artifact retention.
- S1-07 (3): Sentry/analytics adapters disabled by default and covered by privacy-safe event contracts.
- S1-08 (3): add legal/accessibility route placeholders explicitly marked non-production until content approval.

Exit criteria:

- preview deployment works from a clean clone;
- 320px through desktop shell meets design and keyboard acceptance;
- mode transitions do not trigger route-level unmount of workspace;
- no secret is present in client output.

### Sprint 2 — Framework-neutral globe engine (50 points)

Goal: render the current globe reliably behind a stable adapter.

Stories:

- S2-01 (8): extract/port scene, camera, lights, Earth, atmosphere, starfield, controls into `GlobeEngine`.
- S2-02 (8): port resource registry and deterministic disposal; add context-loss recovery.
- S2-03 (8): implement render scheduler with idle invalidation and visibility suspension.
- S2-04 (5): port texture loader, fallbacks, DPR/capability tiers, ResizeObserver sizing.
- S2-05 (8): move boundary parsing toward worker boundary; load Topo/Geo fixtures with progress and fallback.
- S2-06 (5): build `GlobeStage` client adapter and static/no-WebGL fallback.
- S2-07 (5): engine lifecycle, memory, resize, and context tests.
- S2-08 (3): performance dashboard available only in development.

Exit criteria:

- visual globe baseline approved at four viewports;
- one canvas/context per workspace;
- idle rendering budget and interaction FPS meet Sprint 0 thresholds;
- 20 mount/unmount or recovery cycles show no material leak;
- WebGL unavailable state retains useful product access.

### Sprint 3 — Country domain, interaction, and Explore & Compare (47 points)

Goal: deliver the improved default mode and canonical foundation used by quiz and expeditions.

Stories:

- S3-01 (8): canonical ISO country catalog and alias normalization with golden tests.
- S3-02 (8): port raycast/country index interaction and selectable mesh behavior behind engine events/commands.
- S3-03 (5): country tooltip/facts and keyboard focus model.
- S3-04 (5): accessible search combobox with alias/ISO/capital matching.
- S3-05 (8): comparison store, five-country rule, URL restoration, globe synchronization.
- S3-06 (8): comparison table, sorting, units, missing values, responsive behavior.
- S3-07 (3): discovery recording hooks with stable country IDs.
- S3-08 (2): evaluate GPU ID picking with benchmark; accept/reject in ADR.

Exit criteria:

- FR-03–FR-08 pass parity tests;
- all input methods reach the same country identity;
- no duplicate alias maps exist;
- comparison remains usable without WebGL;
- URL restoration does not reinitialize engine.

### Sprint 4 — Local-first persistence and migration (47 points)

Goal: protect existing user progress before adding feature writes.

Stories:

- S4-01 (8): repository interfaces and versioned schemas for sessions/stats/discoveries/achievements/settings/sync queue.
- S4-02 (8): adapters for existing IndexedDB databases and transactional migration journal.
- S4-03 (8): migration tests against anonymized production-shaped fixtures, interruption/retry, downgrade-safe retention.
- S4-04 (5): offline/online state, pending queue UI, retry/backoff engine.
- S4-05 (5): cache versioning that clears replaceable API caches only.
- S4-06 (5): data export/recovery diagnostic for local progress.
- S4-07 (5): service worker precache/runtime policy and update UX.
- S4-08 (3): storage quota/eviction handling and telemetry.

Exit criteria:

- existing Angular local progress appears unchanged in Next.js;
- interrupted migrations resume safely;
- no user database is cleared by app/cache version change;
- anonymous writes work offline and sync queue survives reload.

### Sprint 5 — Quiz Arcade and learning review (57 points)

Goal: ship all four quiz modes with exact scoring and persistence parity.

Stories:

- S5-01 (8): pure quiz reducer/state machine and visibility/timer decision.
- S5-02 (8): deterministic question generator port with golden fixtures and recent-question policy.
- S5-03 (5): scoring/streak/difficulty/time rules with exhaustive table tests.
- S5-04 (8): accessible setup and HUD integrated with globe interaction modes.
- S5-05 (5): flag, capital, facts, and find-country answer components.
- S5-06 (5): results/review/replay/statistics surfaces.
- S5-07 (5): crash/reload journal and exactly-once completed-session persistence.
- S5-08 (5): quiz keyboard/screen-reader/reduced-motion E2E.
- S5-09 (3): performance and question-data integrity review.
- S5-10 (5): explanations, missed-concept tagging, personal bests, and “practice my misses” session generation.

Exit criteria:

- four selectable modes × three difficulties × four counts pass generation contracts;
- seeded Angular/React scoring outputs match;
- timeout, stop, reload, and duplicate-submit paths are covered;
- results persist offline and do not duplicate;
- every scored answer has an explanation/review path and missed concepts can produce a valid practice session.

### Sprint 6 — Authentication, cloud sync, profile, and Passport (60 points)

Goal: connect identity/cloud without weakening local-first behavior.

Stories:

- S6-01 (8): Supabase SSR browser/server clients, middleware/callback validation, auth session tests.
- S6-02 (8): sign-up/sign-in/Google/reset-password dialogs/routes with robust errors and focus management.
- S6-03 (8): typed repositories and ordered Supabase migrations/generated types.
- S6-04 (8): entity-specific sync merge rules, idempotency, retry, pending counts.
- S6-05 (5): anonymous-to-account migration and three prompt triggers.
- S6-06 (5): profile/account sheet and display-name updates.
- S6-07 (5): 14 legacy achievement definitions/progress/unlock queue with local/cloud continuity and revised non-bird criteria.
- S6-08 (5): two-user RLS and cross-account isolation test suite.
- S6-09 (3): account data export/deletion behavior aligned with approved policy.
- S6-10 (5): Passport read model and UI for stamps, discoveries, mastery, achievements, daily history, personal bests, and next goal.

Exit criteria:

- auth callbacks never expose tokens in workspace URLs/logs;
- user A cannot read/write user B private data;
- repeated sync/migration produces no duplicates or regression;
- losing network/auth never loses local progress;
- legal content accurately describes behavior;
- Passport derives consistently from local sources offline and reconciles after cloud sync.

### Sprint 7 — World Expeditions platform (60 points)

Goal: replace Bird Migration with an extensible, offline-first geography adventure system.

Stories:

- S7-01 (8): define the versioned expedition/stop/task/source/stamp schema with Zod validation and content compatibility rules.
- S7-02 (8): build the content repository, offline asset manifest, per-pack failure isolation, and authoring validation CLI.
- S7-03 (8): adapt legacy path/marker/camera/particle techniques into the generic `RouteLayer`; exclude GBIF/bird code from production bundles.
- S7-04 (8): build Expedition Library with featured, continue, new, completed, filter, offline, and content-error states.
- S7-05 (8): build Expedition Runner and typed task registry for locate, choice, ordering, compare, and route clues.
- S7-06 (5): implement checkpoint/resume, scoring/hints/explanations, idempotent completion, personal best, and stamp award.
- S7-07 (5): complete keyboard, screen-reader, non-canvas, reduced-motion, refresh, content-version, and offline E2E.
- S7-08 (5): author and review Wonders of the World and Capital Relay as production-complete packs.
- S7-09 (5): author and review Border Quest, Climate Lines, and Time Zone Chase as production-complete packs.

Exit criteria:

- all five launch packs pass schema, content, source, geopolitical-language, accessibility, and offline review;
- the runner supports all five task types without pack-specific UI branching;
- route animation starts/stops predictably, leaves no resources, and has a static alternative;
- refresh resumes the last completed stop and content-version mismatch fails safely;
- Bird Migration, GBIF clients, species caches, and wildlife UI are absent from the production dependency graph/bundle.

### Sprint 8 — Daily challenge, Rankings, and product polish (52 points)

Goal: close remaining parity and unify the whole product.

Stories:

- S8-01 (8): server-authoritative leaderboard ingestion/ranking and protected database path.
- S8-02 (5): ranking periods/modes, own rank, refresh, stable loading/empty/error UI.
- S8-03 (8): deterministic UTC Daily World Challenge generator/version contract and three-stage runner.
- S8-04 (5): daily completion, personal best, non-punitive streak history, offline behavior, and server validation for competitive ranks.
- S8-05 (5): spoiler-safe local result-card export with explicit share handoff.
- S8-06 (5): notification/toast/achievement queue and durable error surfaces.
- S8-07 (5): final responsive pass for all modes at acceptance viewports.
- S8-08 (5): replace functional emoji, stray colors/radii/glass, and duplicated UI patterns.
- S8-09 (3): product copy, source freshness, help/instructions, metadata/social assets.
- S8-10 (3): analytics event map with consent/privacy validation.

Exit criteria:

- no client can forge an accepted rank or daily completion;
- the same UTC date/content version produces the same challenge while answer order remains valid and tested;
- every mode satisfies the shared state matrix;
- design preflight remains >2 on every axis (target 4);
- side-by-side screens read as one product.

### Sprint 9 — Hardening, accessibility, performance, and release (58 points)

Goal: prove production readiness and cut over safely.

Stories:

- S9-01 (8): complete Chromium PR E2E and scheduled/release Firefox/WebKit/mobile matrices.
- S9-02 (8): WCAG 2.2 AA audit, axe, keyboard, 200% zoom, forced colors, VoiceOver and NVDA sessions.
- S9-03 (8): visual regression approval across modes/states/viewports.
- S9-04 (8): performance/memory/load test against Sprint 0 baseline on all device tiers.
- S9-05 (5): security review: RLS, CSP, redirects, headers, dependency/SAST, abuse cases.
- S9-06 (5): production service-worker upgrade test from Angular and prior Next preview.
- S9-07 (5): canary release, monitoring dashboards, alerts, kill switches, rollback rehearsal.
- S9-08 (5): legal/privacy/accessibility final approval and operational runbooks.
- S9-09 (3): remove stale claims and mark Angular docs/archive clearly.
- S9-10 (3): verify legacy Bird Migration/GBIF assets and dependencies are either archived with attribution or removed from production output.

Exit criteria:

- all FR/NFR acceptance evidence attached to release candidate;
- zero P0/P1 defects and no unowned P2 accessibility/security/data issue;
- performance is no worse than the agreed baseline and improves idle/startup budgets;
- rollback restores prior app without database corruption;
- product, engineering, QA, accessibility, security, and operations sign off.

## 12. Cross-sprint definition of ready

A story is ready only when it has:

- linked FR/NFR and parity behavior;
- designs for default, loading, empty, error, offline, responsive, and reduced-motion states as applicable;
- typed input/output and persistence/API contract;
- accessibility semantics and keyboard behavior;
- test plan and measurable acceptance;
- dependency/feature-flag/migration/rollback notes;
- no unresolved decision that changes its scope by more than one story size.

## 13. Cross-sprint definition of done

A story is done only when:

- code is strict-type clean, reviewed, formatted, and documented where the boundary is non-obvious;
- unit/component/contract tests pass without unexplained console noise;
- E2E/visual/a11y evidence is updated for user-visible behavior;
- loading/error/offline and cleanup paths are implemented;
- observability contains no sensitive data;
- performance budgets are checked for engine/data-heavy changes;
- migration is idempotent and rollback/feature-disable is documented;
- product and design acceptance matches the locked specs.

## 14. Release and rollback

1. Deploy Next.js previews against a non-production Supabase project.
2. Run shadow reads and compare local/cloud results; do not dual-write until idempotency is proven.
3. Invite internal users, then a small authenticated canary.
4. Enable production for a percentage or separate hostname while Angular remains available.
5. Monitor client error rate, context loss, sync failures, migration failures, auth callbacks, session duplication, Web Vitals, and memory/FPS samples.
6. Roll back by routing traffic to Angular and disabling Next cloud writes; local schema remains backward-compatible for the agreed window.
7. Retire Angular only after two stable release windows and verified local/cloud data integrity.

## 15. Key risks and mitigations

| Risk | Likelihood/impact | Mitigation |
|---|---|---|
| Framework rewrite and 3D rewrite compound | high/high | raw Three adapter first; defer R3F |
| User progress lost during IndexedDB migration | medium/critical | fixture-backed transaction journal, preserve old stores, export/recovery |
| Persistent shell accidentally remounts globe | medium/high | architecture test counts canvases/contexts across mode/history changes |
| Sync duplicates/corrupts aggregates | high/high | stable IDs, canonical sessions, entity rules, idempotency and two-device tests |
| Leaderboard can be forged | high/high | protected server/database computation |
| Mobile panels obscure globe | medium/medium | bottom-sheet snap rules and landscape acceptance |
| Accessibility remains nominal only | medium/high | non-canvas paths and manual AT release gate |
| Expedition content becomes the schedule bottleneck | medium/high | schema/authoring CLI early, five bounded packs, named content owner, review checklist |
| Expedition facts become stale or politically insensitive | medium/high | source/date fields, content versions, geopolitical-language review, correction path |
| Service-worker version mismatch | medium/high | explicit cache namespace, schema compatibility, upgrade E2E |
| Visual redesign expands rebuild scope | medium/medium | locked design tokens/components; product-led but bounded interaction model |

## 16. Success metrics

Product:

- quiz completion rate and return rate do not regress after cutover;
- country selection-to-comparison completion improves;
- expedition start-to-completion and explanation-review rates establish a healthy learning loop;
- daily challenge completion and seven-day return are measured without punitive messaging;
- Passport users can identify a clear next goal in usability testing;
- anonymous-to-account conversion is measured without blocking anonymous use;
- sync failures and duplicate sessions trend to zero.

Engineering:

- one globe context through mode switching;
- near-zero idle renders;
- no material heap/GPU growth after the defined cycle test;
- full merge suite is reliable with no critical exclusions;
- production errors, migration failures, and auth callback failures meet agreed SLOs.

Accessibility:

- all core flows complete by keyboard;
- equivalent facts, comparison, and quiz paths exist without interpreting the canvas;
- zero serious/critical automated violations and no release-blocking findings from manual AT testing.

## 17. Product expansion roadmap

The rebuild already contains enough new product surface. Additions must follow measured usage and must reuse the country, quiz, expedition, and progress domains rather than creating isolated modes.

### Launch: make the core loop complete

1. World Expeditions with five reviewed packs.
2. Passport combining stamps, country discoveries, quiz mastery, achievements, daily history, and personal bests.
3. Daily World Challenge with locate, compare, and clue stages.
4. Continue panel for the last valid quiz or expedition.
5. Answer explanations and results review.
6. Practice my misses.
7. Spoiler-safe result-card export.

### Next: deepen learning and replayability

1. **Weekly expedition pack:** ship new content through the same validated schema.
2. **Country collections:** private local-first lists such as Places I want to visit or Countries I mastered.
3. **Compare stories:** sourced authored prompts explaining meaningful contrasts between selected countries.
4. **Mastery map:** noncompetitive visualization of confident, learning, and unseen countries, with a non-color legend.
5. **Challenge remix:** deterministic sessions assembled from completed expedition concepts and recent mistakes.
6. **Explorer milestones:** replace shallow activity counts with goals such as accurately identifying every country in one region.

### Later: validate before committing

1. **Classroom mode:** assignment codes, teacher-selected packs, and privacy-preserving aggregate results.
2. **Geo Duel:** short head-to-head quiz only after server validation, anti-cheat, safety, and matchmaking are designed.
3. **Historical journeys:** dated boundary/capital stories only with licensed datasets and careful geopolitical framing.
4. **Community expedition authoring:** only with source requirements, moderation, reporting, preview, and version governance.
5. **Optional current-data layers:** population, climate, or development stories only when source reliability, update ownership, and caching costs are accepted.

Explicitly reject for this product: generic chat, public social feed, loot boxes/currency, punitive streak loss, engagement notifications, and a marketplace of unreviewed facts.

## 18. First implementation ticket

Do not start by converting `App` or `Globe` line-for-line. Start Sprint 0 with the live parity capture and data/schema inventory, then create the Next shell and a minimal `GlobeEngine` contract. The first vertical slice is:

> Open `/`, load one persistent globe, search for a country, focus it, add it to a two-row comparison table, reload offline, and recover the same selection without remounting the engine.

That slice exercises the architecture’s hardest boundaries—Next server/client composition, Three lifecycle, canonical country identity, local persistence, URL state, responsive UI, and accessibility—before the larger features depend on them.

The first new-product slice follows immediately afterward:

> Load one two-stop expedition from validated content, focus each stop on the same globe, complete a locate task and a comparison task, reload between stops, resume safely, award one Passport stamp exactly once, and replay for a personal best.

That proves World Expeditions is a reusable product platform rather than a renamed hard-coded tour.

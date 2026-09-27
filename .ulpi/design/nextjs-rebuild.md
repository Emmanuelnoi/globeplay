# GlobePlay Next.js Rebuild — UX and Component Specification

Status: implementation-ready  
Parent design language: [DESIGN.md](./DESIGN.md)  
Engineering handoff target: `nextjs-senior-engineer`  
Scope: product-led successor to the current Angular product in Next.js and React

> Every screen must read as the same product if placed side by side.

## Product outcome

Build the best version of GlobePlay around its strongest concept: a persistent, responsive 3D globe as a playful geography-learning surface. Preserve exploration, comparison, quiz progress, accounts, and rankings, but deliberately replace Bird Migration with World Expeditions: curated, replayable journeys that combine camera travel, routes, country interaction, short challenges, stories, and passport rewards. The new product favors coherent learning and repeat engagement over feature-for-feature parity.

## Experience invariants

1. The globe mounts once per workspace session and survives mode changes.
2. Anonymous users can explore, compare, play quizzes, and accumulate progress offline.
3. Signing in preserves and merges anonymous progress.
4. Only one primary feature workbench is active at a time.
5. Mode, selected country set, and non-sensitive filters are linkable through URL search parameters without turning modes into globe-destroying pages.
6. All critical globe actions have non-canvas equivalents.
7. Failure of auth, analytics, Supabase, optional enrichment data, or a texture must not make core exploration unusable.
8. Every session offers a clear next action: explore, continue an expedition, play the daily challenge, or improve a personal best.
9. Progress rewards learning breadth and mastery, not time-on-site or repetitive clicking.

## Information architecture

### Routes

| Route | Rendering | Purpose |
|---|---|---|
| `/` | server shell + client workspace | persistent globe and all four modes |
| `/auth/callback` | route handler | Supabase OAuth/email callback |
| `/auth/reset-password` | server shell + client form | password recovery completion |
| `/privacy` | server | accurate privacy policy |
| `/terms` | server | accurate terms |
| `/accessibility` | server | accessibility statement and known limitations |
| `/offline` | static fallback | actionable offline state |

Workspace query contract:

`/?mode=explore|quiz|expeditions|rankings&countries=US,CA&expedition=wonders&stop=2&period=weekly`

Invalid or unsupported parameters fall back safely, are removed with `replaceState`, and never crash the globe. Quiz answers, auth tokens, emails, and private progress never enter the URL.

### Workspace regions

1. Skip link and global status announcements.
2. Persistent globe stage.
3. Primary navigation.
4. Mode workbench.
5. Context layer: country tooltip, search, camera controls.
6. Account/sync control.
7. Toast and achievement announcement layer.

## Primary user flows

### Explore and compare countries

Entry: `/` defaults to `mode=explore`.

1. Globe loads progressively: static star field/skeleton, Earth texture, boundaries, interaction ready.
2. Hover/focus identifies a country by name.
3. Single click/focus selects a candidate and opens country facts.
4. Double click, explicit “Add to comparison,” or search selection adds it to the comparison set.
5. Selected countries receive synchronized globe highlighting and table rows.
6. User sorts by name, HDI, GDP per capita, population, life expectancy, or happiness.
7. User removes one country or clears the set.

Rules:

- Maximum five selected countries. The sixth attempt explains the limit and offers to replace one.
- Search supports aliases and spelling variants; normalization lives in one shared domain module.
- URL reflects selected ISO alpha-2 codes.
- Empty: “Select a country on the globe or search by name.”
- Country data missing for a metric renders “Not available,” never zero.
- Offline works from packaged country data and cached assets.

### Play a geography quiz

1. Select Quiz mode.
2. Choose one of four shipped modes: Find Country, Capital Match, Flag ID, Facts Guess.
3. Choose Easy (60s), Medium (45s), or Hard (30s).
4. Choose 5, 10, 15, or 20 questions.
5. Start; controls transition from setup to the quiz HUD without remounting the globe.
6. Select a country on the globe or choose an answer, depending on question type.
7. Confirm; show correctness, answer, score delta, and streak without relying on color.
8. Continue through results; persist session locally.
9. Results show final score, accuracy, best streak, total time, and per-question review.
10. User can replay configuration, change setup, or view statistics.

Rules:

- `explore-learn` exists in the current type model but is not a shipped selectable mode; do not expose it without a product decision.
- Timer pauses when the page is hidden only if explicitly decided in Sprint 0; document and test the choice.
- Timeout is an explicit incorrect result, not a silent advance.
- A recovery reload must not duplicate a completed session.
- Announce question changes, 10-second threshold, timeout, correctness, and final result; do not announce every second.

### Complete a World Expedition

Goal: learn a connected geography story through active stops rather than passively watching a data layer.

Launch expedition packs:

- Wonders of the World: locate major natural and human landmarks.
- Capital Relay: travel between capitals and solve a clue at each stop.
- Border Quest: identify neighboring countries and enclaves.
- Climate Lines: follow the equator, tropics, polar circles, and representative biomes.
- Time Zone Chase: reason about local time while traveling east and west.

Flow:

1. Select World Expeditions.
2. Browse available, in-progress, completed, and locked packs. Each pack shows 3–8 stops, expected duration, difficulty, completion, and offline availability.
3. Open a pack preview with its learning goal and route, then choose Start or Continue.
4. The globe travels to the active stop and presents one focused task: locate a country, choose an answer, order places, inspect a comparison, or follow a route clue.
5. Submit the task. Correctness, explanation, source, score, and optional hint cost are shown together.
6. Continue to the next stop. Completed legs draw a restrained route line; the active leg uses the orbital locator.
7. Finish to receive a score, accuracy, discoveries, personal best comparison, and a passport stamp.
8. Replay for mastery, choose another expedition, or enter the daily challenge.

Rules:

- Expedition content is versioned, validated JSON/TypeScript content, bundled for offline use at launch. Remote publishing is a later capability, not a launch dependency.
- The route, particles, camera-tour logic, markers, and timeline concepts from Bird Migration may be reused at the engine level, but no bird/GBIF UI, data contract, cache, or product terminology carries into the new experience.
- A task never requires interpreting animation alone. Reduced motion uses instant camera placement, static route segments, and explicit Previous/Next controls.
- Closing or refreshing saves the last completed stop; an unfinished answer is restored only if its content version still matches.
- Hints reduce score but never block completion. Explanations teach why an answer is correct.
- Expedition completion is idempotent and cannot award the same stamp twice.

### Play the Daily World Challenge

1. From the home status area or Expeditions, open the challenge seeded for the current UTC date.
2. Complete a three-stage mix: locate, compare, and clue.
3. Receive a daily score, accuracy, completion time, and streak status.
4. Share an outcome card containing no answer spoilers or personal data.

Rules:

- Anonymous play works offline when the daily seed/content bundle is available.
- A missed day does not punish the user with manipulative messaging.
- Competitive daily rankings accept only server-validated challenge versions and signed completion payloads.

### Authenticate and synchronize

1. User selects Sign In from account control.
2. Sign in with email/password or Google; switch to sign-up or password recovery.
3. Successful authentication returns to the same workspace mode.
4. Local progress is merged, then queued for upload; sync state is visible.
5. Profile exposes display name, email, stats, sync retry, and sign out.

Rules:

- Prompt anonymous users after three quizzes, ten discoveries, or first achievement, at most once per browser until they explicitly open sign-up.
- Closing the prompt never blocks continued anonymous use.
- Merge is idempotent. Sessions dedupe by stable session ID; aggregate stats are recomputed from canonical sessions where possible; achievement progress uses max; discoveries use earliest first-discovered and latest last-interacted.
- Never access a private Supabase client property from another module; expose typed repositories.
- Pending/offline writes remain visible and retryable.

### View Rankings and achievements

1. Select Rankings mode.
2. Choose global/weekly/monthly scope and game mode filter.
3. See ranked rows, own rank when authenticated, loading/empty/error states, and refresh.
4. Browse 14 achievements across quiz, discovery, exploration, and milestone categories.
5. Locked achievements show progress and criteria; unlocked items show date.

Rules:

- Leaderboards are publicly readable; write policy is own rows only.
- Rank must be server-authoritative or computed in a protected database function before launch; never trust a client-submitted rank.
- Demo seed data and real production schema must be separate migrations.

## Component specification

### `GlobeWorkspace`

Responsibility: compose persistent client state and surfaces. It does not own Three.js objects.

Props: initial authenticated session summary, feature flags.  
State: active mode, overlay stack, sync connectivity.  
States: booting, ready, degraded-WebGL, fatal.  
Accessibility: landmark structure, skip target, one polite and one assertive live region.  
Responsive: fills viewport using `100dvh`; handles safe-area insets.

### `GlobeStage`

Responsibility: canvas host and imperative engine lifecycle.

Public commands: focus country, set selected countries, set interaction mode, render route, focus expedition stop, set reduced motion, reset camera, dispose.  
Events: country hover/focus/select, camera settled, context lost/restored, ready, performance tier changed.  
States: capability check, loading with stage/progress, ready, context lost, static fallback, unrecoverable error.  
Accessibility: `role="application"` only if its complete keyboard model is delivered; otherwise use `role="img"` plus adjacent controls/table. Accessible name and instructions are required.  
Performance: dynamic client import, ResizeObserver, DPR cap, render invalidation, explicit disposal, one engine instance.

### `PrimaryNavigation`

Items: Explore & Compare, Quiz Arcade, World Expeditions, Rankings.  
Desktop: left rail, collapsible.  
Mobile: bottom navigation.  
Interaction: arrow keys optional; Tab must remain conventional. Activate with Enter/Space.  
State: active item uses `aria-current="page"` even though the route shell persists.

### `ModeWorkbench`

Responsibility: owns panel shell, collapse/sheet behavior, title, help, status slot, and mode content.  
Desktop: bottom-centered panel.  
Mobile: accessible bottom sheet with visible drag handle plus button-based expand/collapse alternative.  
State: collapsed state is per-mode and persisted locally.

### `CountrySearchCombobox`

Radix Popover + command/listbox semantics. Search name, official name, aliases, ISO codes, and capital. Debounce only if dataset moves off-client. Arrow navigation, Home/End, Enter select, Escape close. Show “already selected” and “comparison full” states.

### `ComparisonTable`

Columns: country, capital, GDP/capita, HDI, population, life expectancy, happiness, remove. Sort state reflected with `aria-sort`. Mobile retains table semantics and scrolls; an optional stacked list is allowed only if it contains equivalent labels and ordering.

### `QuizSetup`, `QuizHUD`, `QuizResults`

Setup uses radio groups for mode/difficulty and a select or segmented group for count. HUD contains progress, timer, score, streak, prompt, answer control, confirm, and stop. Results contains summary and review. Confirm requires a selected answer. Stop asks for confirmation only after at least one recorded answer.

### `ExpeditionLibrary`

Purpose: find and resume curated journeys without turning the screen into a generic card grid. Use a featured expedition with a route preview, then grouped compact rows for Continue, New, and Completed. Filters are topic, duration, and difficulty. Each item exposes title, learning goal, stops, estimated duration, completion, offline status, and Start/Continue.

States: loading manifest, empty filter, partial download, content-version mismatch, offline available, offline unavailable, completed, locked, and recoverable content error. On mobile, filters open in a sheet and rows remain one-column.

### `ExpeditionRunner`

Purpose: coordinate a route and one task at a time while the globe remains primary. Contains stop progress, concise story text, source link, task renderer, hint, submit/continue, and exit. It supports locate-country, multiple-choice, ordering, comparison-insight, and route-clue task types through a typed registry.

Keyboard: conventional Tab order; number keys may choose answers only when announced in help; Enter submits only while the submit control is focused. Camera movement never steals focus. Stop changes move focus to the new stop heading and announce “Stop 2 of 5.”

### `RouteLayer`

Purpose: render expedition legs, stop markers, completion state, and optional particles behind the engine boundary. It accepts serializable route snapshots, not React children or store objects. Reduced motion disables particles and animated drawing. Completed, active, and upcoming legs differ by line style and label as well as color.

### `Passport`

Purpose: make learning progress collectible. Shows expedition stamps, country discoveries, quiz mastery, daily streak history, and next meaningful goal. Stamps use authored geometric marks and country/route imagery, never generic trophy-card repetition. Locked stamps explain the requirement; secret achievements reveal only an honest clue.

### `RankingsView` and `AchievementGallery`

Rankings uses tabs for period and a select for game mode. Maintain a stable table during refresh. Achievement gallery is grouped by category, not a flat decorative card grid; use progress bars with text values.

### `AccountMenu` and auth dialogs

Account menu is a true menu only for discrete commands. Profile content opens in a sheet/dialog instead of nesting a full application panel in a menu. Auth forms include persistent labels, password visibility control, strength requirements, server error summary, and field errors. Password reset callback is a route, not URL-hash parsing inside the workspace.

### `SyncStatus`, `ToastRegion`, `AchievementAnnouncement`

Sync states: local-only, offline, pending count, syncing, synced time, error/retry. Toasts do not contain essential information that disappears. Achievement announcements are polite and queue rather than overlap.

## State matrix

Every feature must implement the following where applicable:

| State | Required behavior |
|---|---|
| Initial | show meaningful default and next action |
| Loading | name the resource/stage; preserve stable layout |
| Empty | explain why and offer one primary action |
| Partial | render available data; mark unavailable fields |
| Success | confirm without blocking continued use |
| Validation error | bind message to field and summary |
| Recoverable error | explain impact, preserve state, Retry |
| Fatal error | static fallback, diagnostics ID, reload option |
| Offline | retain packaged/cached features; show pending writes |
| Unauthorized | keep anonymous capabilities; invite sign-in |
| Reduced motion | static/instant alternative |
| WebGL unavailable | country search/table and quiz choice fallback |

## Content rules

- Product name: GlobePlay. Keep repository/package name as a technical identifier only.
- Use “Explore & Compare,” “Quiz Arcade,” “World Expeditions,” “Rankings,” and “Passport” consistently.
- Use sentence case in controls and headings.
- Explain what happened and what remains safe: “This expedition could not load. Your globe and saved progress are still available.”
- Do not claim live, current, or real-time data unless the UI shows source, date, and freshness and the production data path is enabled.
- Do not claim “no accounts” or “no cloud storage”; the product has both.

## Visual acceptance criteria

- Globe occupies the dominant visual area at all supported viewport sizes.
- Only one accent family appears across features.
- No functional emoji remains; use Lucide icons and text.
- Panels use the two-radius rule and do not nest decorative cards.
- All body/supporting text meets WCAG AA contrast.
- 320px wide portrait and 568px high landscape layouts retain access to navigation, globe controls, and panel collapse.
- UI screenshots at 390×844, 768×1024, 1440×900, and 1920×1080 pass approved visual regression thresholds.

## Design QA checklist

- Compare implementation against this file and `DESIGN.md` side by side.
- Test mouse, keyboard-only, touch emulation, reduced motion, forced colors, 200% zoom, and screen-reader announcements.
- Verify mode changes do not add a new canvas or WebGL context.
- Verify all loading, empty, partial, error, offline, and WebGL fallback states.
- Verify URL back/forward restores mode and non-sensitive filters without resetting the scene.
- Verify font fallback does not break table widths or HUD layout.

## Engagement additions and scope order

### Launch with the rebuild

- Passport: expedition stamps, country discoveries, quiz mastery, achievements, and personal bests in one progress model.
- Daily World Challenge: one short deterministic mixed challenge, usable anonymously.
- Continue panel: resume the last quiz or expedition from the default workspace.
- Explanations and review: every scored activity teaches after the answer.
- Personal bests: compete against prior accuracy/time before pushing global competition.

### Add after launch metrics are stable

- Practice my misses: generate a session from recently incorrect countries/concepts.
- Country collections: user-created shortlists such as “Places I want to visit,” local-first and private by default.
- Compare stories: authored prompts that explain why two selected countries differ, with source/date labels.
- Weekly expedition pack: new curated content using the same versioned schema.
- Spoiler-safe result cards: downloadable/shareable image generated locally unless the user explicitly shares it.

### Explore later, behind validation

- Classroom mode with teacher-created assignment codes and aggregate, privacy-preserving results.
- Head-to-head Geo Duel using the existing quiz engine, only after anti-cheat and moderation are designed.
- Historical snapshots and boundary change stories, only with licensed, dated datasets and careful geopolitical language.
- Community-authored expeditions, only after content review, sourcing, abuse reporting, and moderation exist.

Do not add chat, an undifferentiated social feed, collectible currencies, loot mechanics, punitive streaks, or notification pressure. They do not strengthen the geography-learning promise.

## Design preflight

| Axis | Score (0–4) | Evidence |
|---|---:|---|
| Flow coverage | 4 | all four modes, auth/sync, profile, errors, offline, fallback |
| State coverage | 4 | shared state matrix plus feature-specific rules |
| Component readiness | 4 | responsibilities, semantics, responsive behavior, APIs |
| Visual lock | 4 | inherited exact palette, type, radius, icon, spacing, motion |
| Accessibility | 4 | keyboard/canvas alternatives/dialog/timer/sheet requirements |
| Engineering handoff | 4 | route/query contract, invariants, events, acceptance criteria |

## Build handoff

- Target: `nextjs-senior-engineer`.
- Design system: Radix primitives composed through shadcn/ui and themed only with `DESIGN.md` tokens.
- Instruction: Implement exactly this spec. Theme the design system with our locked tokens; do not redesign or re-implement its components.
- Product boundary: archive Bird Migration as a legacy Angular feature. Reuse only generic engine techniques and assets whose license and meaning remain valid for expeditions.

# World Expeditions — Product and UX Specification

Status: implementation-ready feature specification  
Parent design language: [DESIGN.md](./DESIGN.md)  
Target: `nextjs-senior-engineer`  
Design system: Radix UI primitives composed through shadcn/ui and themed with the locked tokens

> Every screen must read as the same product if placed side by side.

## Design read

World Expeditions should feel like plotting a purposeful route across an illuminated field atlas: focused, tactile, and curious, never like watching a screensaver or browsing a generic course catalog. It stays within the locked **Nocturne Orbital Console** direction. The orbital locator becomes the active-stop marker; completed route legs form the visual memory of the journey.

Taste dials: design variance 6/10, motion intensity 5/10, visual density 6/10. Motion supports geographic orientation and stops immediately under reduced-motion preferences.

## Product job

As a geography learner, I want to travel through a short connected story and solve something at each location so that I remember relationships between places, not isolated facts.

World Expeditions replaces Bird Migration because it:

- serves the primary geography-learning promise;
- uses the globe, routes, camera, markers, particles, and tour capability more broadly;
- supports repeatable authored content without a fragile live-data dependency;
- connects directly to quizzes, discoveries, achievements, Passport, daily challenges, and rankings;
- remains fully usable offline and through non-canvas controls.

## Launch pack portfolio

| Pack | Learning goal | Example task mix | Stops | Difficulty |
|---|---|---|---:|---|
| Wonders of the World | place major natural and human landmarks in geographic context | locate, choice, route clue | 7 | easy |
| Capital Relay | connect countries to capitals across regions | locate, choice, ordering | 6 | easy/medium |
| Border Quest | understand neighbors, enclaves, and regional adjacency | locate, ordering, route clue | 6 | medium |
| Climate Lines | connect latitude to climate and representative biomes | route clue, compare, choice | 5 | medium |
| Time Zone Chase | reason about longitude and local time | ordering, choice, route clue | 6 | medium/hard |

Each pack has one explicit learning objective. It may contain facts, but must not become a list of unrelated trivia.

## Flow: browse, start, complete, and replay

```text
[Open World Expeditions]
          │
          ▼
[Continue last journey?] ── yes ──▶ [Resume next incomplete stop]
          │ no
          ▼
[Browse/filter packs] ──▶ [Preview route + learning goal]
          │
          ▼
[Start]
          │
          ▼
[Orient globe to stop] ──▶ [Story + one task]
          │                         │
          │               [Hint? applies score cost]
          │                         │
          └────────────────▶ [Submit answer]
                                    │
                          [Explanation + source]
                                    │
                         more stops? ├─ yes ─▶ next stop
                                    │ no
                                    ▼
                     [Results + Passport stamp]
                                    │
                 ┌──────────────────┼──────────────────┐
                 ▼                  ▼                  ▼
              [Replay]       [Next expedition]   [Daily challenge]
```

### Entry points

- primary navigation, World Expeditions;
- Continue module in the default workspace;
- Passport stamp/goal deep link;
- `/?mode=expeditions&expedition=<id>`;
- weekly content announcement, only after the user has opted into product updates.

Authentication is not required. Cloud sync and competitive ranks are enhancements to local completion.

### Exit behavior

- Before submitting the first stop, exit immediately.
- After progress exists, exit saves the last completed stop and returns to the library with a Continue row.
- Refresh restores the next incomplete stop if the content version still matches.
- If content changed incompatibly, preserve the old completion record, explain that the journey was updated, and restart the new version only with user action.

## Expedition state model

```text
unavailable
  └─▶ available
       ├─▶ downloading ─▶ available-offline
       ├─▶ active ─▶ evaluating ─▶ feedback ─▶ active
       │                                      └─▶ completed
       ├─▶ content-error
       └─▶ locked

active may become paused-offline, paused-version-mismatch, or recoverable-error.
completed may become replaying without revoking the original stamp.
```

### State requirements

| State | UI and behavior |
|---|---|
| Library loading | preserve layout; orbital locator + “Loading expedition catalog” |
| No filter results | state which filters caused it; Clear filters is primary |
| Offline, bundled pack | Start/Continue normally with Offline available label |
| Offline, unavailable pack | explain download requirement; no dead Start button |
| Partial asset failure | use text/static marker fallback; keep task usable |
| Invalid content | isolate pack, display content ID and Retry; other packs remain available |
| Active | show stop count, exit, story, source, task, one primary action |
| Evaluating | lock duplicate submission; retain chosen answer |
| Incorrect | state selected and correct answers, explanation, score impact, Continue |
| Correct | state correctness, explanation, score gain, Continue |
| Version mismatch | preserve old record, explain update, offer Restart updated version |
| Complete | summary, stamp, review, personal best, Replay/Next/Daily actions |
| WebGL unavailable | static map/location text, country search, and identical task/results path |

## Scoring and learning rules

- Base task score is defined by scoring version, not authored arbitrarily per stop.
- Difficulty multiplier and remaining-hint bonus are transparent in results.
- Time may break ties but should not dominate accuracy.
- A hint reduces possible points once; repeated opening does not reduce them repeatedly.
- Incorrect answers still advance after explanation; do not force repetition inside the same journey.
- Personal best compares score, then accuracy, then time under the same content and scoring version.
- Global/daily competitive results require server validation. Local progress never depends on it.
- Stamp is awarded once per pack content lineage. Updated minor copy/source versions do not duplicate it.

## Content contract

Every pack must define:

- stable ID and semantic content version;
- title, concise learning goal, topic, difficulty, expected duration, and locale;
- source list with publisher, direct URL, publication/update date, and accessed date;
- asset manifest and offline size;
- 3–8 ordered stops;
- scoring version and completion rule;
- stamp ID, name, authored geometric mark, and accessible description;
- prerequisites only when learning order truly matters.

Every stop must define:

- stable stop ID and country/location identity;
- camera target plus text/static location fallback;
- story text capped at approximately 90 words before progressive disclosure;
- exactly one primary task;
- hint, answer/evaluation data, explanation, and source references;
- route leg from the prior stop where applicable;
- accessibility description for spatial relationships.

Content is rejected by the authoring validator when identifiers duplicate, sources are missing, routes contain invalid coordinates, task answers cannot be evaluated, required fallback text is absent, or assets exceed the pack budget.

## Component briefs

### `ExpeditionLibrary`

Purpose: discover, resume, and review journeys.

Composition:

- featured expedition with compact globe-route preview;
- Continue row, only when progress exists;
- New expeditions list;
- Completed list;
- topic/duration/difficulty filters;
- offline download/status control where remote packs are later enabled.

Do not render three equal promotional cards. The featured route is the focal point; supporting packs are dense rows with a small route glyph.

Accessibility: lists use headings and links/buttons, not menu semantics. Progress text includes “3 of 6 stops,” not only a progress ring. Filter changes announce result count politely.

### `ExpeditionPreview`

Purpose: establish learning goal, effort, route, sources, and current progress before start.

Primary action: Start or Continue. Secondary: View sources, Download for offline, Back. On narrow screens, the route preview remains above the fold but does not push the learning goal below the first viewport.

### `ExpeditionRunner`

Purpose: host one stop and one task at a time while coordinating the globe.

Inputs: validated pack snapshot, stop index, checkpoint, settings.  
Outputs: answer attempt, hint used, checkpoint committed, completed result, exit.  
Invariant: it sends serializable commands to the engine adapter and never imports Three.js.

Desktop uses a bottom workbench with the stop narrative on the left and task/action on the right. Mobile uses a sheet with collapsed, half, and full states; the collapsed bar always exposes stop progress and Expand.

### `StopProgress`

Displays stop labels or numbers, completed/current/upcoming state, and text “Stop 2 of 6.” More than eight stops is prohibited at launch. Clicking a completed stop opens review without changing completion; upcoming stops cannot be skipped unless the pack explicitly declares free navigation.

### `TaskRenderer`

Typed registry with five implementations:

- `LocateCountryTask`: select via globe or searchable country list;
- `MultipleChoiceTask`: 2–4 choices, randomized deterministically;
- `OrderPlacesTask`: accessible move-up/down controls plus optional drag;
- `CompareInsightTask`: inspect a small sourced comparison then choose/describe the relationship;
- `RouteClueTask`: choose the destination from clue and route context.

All types implement `select`, `validate`, `evaluate`, `restore`, `serializeAttempt`, and an accessible instruction contract. Unknown task types fail the pack before the runner opens.

### `StopFeedback`

Shows correctness in icon + heading + text, selected/correct answer, explanation, source, earned points, and Continue. Focus moves to its heading after evaluation. It does not disappear automatically.

### `RouteLayer`

Engine-owned rendering layer for stop markers and route legs. Completed legs are solid, active leg is emphasized with the orbital locator, upcoming legs are dashed. Line style, marker shape, and labels supplement color. Animation is cancelable; direct globe manipulation cancels camera travel without losing task state.

### `ExpeditionResult`

Shows score, accuracy, hints, time, discoveries, personal-best comparison, stamp, and stop review. One primary next action is selected contextually: Next expedition for first completion, Replay for low mastery, Daily challenge when available. Other actions remain visibly secondary.

### `PassportStamp`

An authored geometric mark tied to the route concept, rendered at 64px detail and 24px compact sizes. Variants: locked, newly earned, earned, updated-pack-complete. It cannot rely on color or shine for status. New-stamp motion is one 180ms reveal and disabled under reduced motion.

## Responsive and input behavior

- At `<640px`, globe remains at least 45% of short-landscape height; the workbench scrolls internally.
- All controls meet 44×44 CSS px touch target in touch layouts.
- Globe selection always has search/list equivalence.
- Drag ordering always has Move up/Move down buttons.
- Camera animation never traps input and exposes Skip animation.
- Back/forward updates library/pack URL state without reconstructing the globe.
- Safe-area insets apply to bottom navigation and sheets.

## Accessibility

- WCAG 2.2 AA target and `DESIGN.md` contrast ratios apply.
- On stop change, focus moves to the stop heading; announce stop position and task type.
- Do not use `role="application"` unless the globe keyboard model is complete. The runner itself uses ordinary document/form semantics.
- Route spatial meaning is described in text, for example: “Travel west from Kenya across central Africa to Ghana.”
- Timed variants are optional and never the only path to a stamp.
- Reduced motion uses instantaneous camera placement, static route legs, no particles, and no animated drawing.
- At 200% zoom, task, feedback, source, exit, and progress remain operable without two-dimensional page scrolling.

## Analytics without surveillance

Allowed events:

- `expedition_previewed`: pack ID/version, entry surface;
- `expedition_started`: pack ID/version, new/resume/replay;
- `expedition_stop_completed`: pack ID/version, task type, correct, hint used, coarse duration bucket;
- `expedition_completed`: pack ID/version, accuracy bucket, new personal best;
- `expedition_exited`: pack ID/version, stop index, explicit exit/error;
- `expedition_content_error`: pack ID/version, validation/error code.

Do not send answer text, email, precise camera movement, free-form content, or a raw user identifier to analytics.

## Acceptance criteria

- Five launch packs pass the content validator and human source/geopolitical review.
- Every pack can be completed offline after its declared assets are available.
- All five task types work with pointer, keyboard, touch, screen reader, and without WebGL.
- Refresh after any completed stop resumes at the correct next stop without duplicate points or stamps.
- Changing modes and browser history never creates another canvas or WebGL context.
- Reduced-motion mode contains no camera tween, route drawing animation, or particles.
- Content errors isolate one pack and never crash the workspace.
- Route engine resources return to baseline after exit/replay cycles.
- Result and Passport state reconcile across anonymous local progress and authenticated cloud sync.

## Design preflight

| Axis | Score | Evidence |
|---|---:|---|
| Distinctiveness | 4 | route-as-memory and orbital active-stop locator are specific to the globe journey concept |
| Hierarchy and focus | 4 | one stop, one task, one primary action; globe remains focal |
| Consistency | 4 | inherits one accent, icon family, radius scale, typography, spacing, and motion |
| Accessibility | 4 | non-canvas paths, task alternatives, focus/announcements, reduced motion |
| State/edge coverage | 4 | offline, partial assets, invalid/versioned content, refresh, replay, WebGL failure |
| Copy quality | 3 | strict learning-goal/story limits and source language; final pack copy still requires content review |
| Restraint | 4 | bounded route effects; no card grid, currency, or decorative gamification |
| Motion motivation | 4 | motion teaches orientation and has instant/static alternatives |

Total: 31/32. No axis is 2 or lower. No corrective redesign was required; copy remains deliberately subject to pack-level editorial review rather than receiving a false perfect score.

## Build handoff

### Current implementation decisions (2026-10-04)

- Keep the same Nocturne identity and existing Radix/shadcn controls. Interactive expeditions may grow the dock to the existing expanded Explore bound (40dvh, maximum 360px) rather than the placeholder 148px. Mobile collapsed/half/full states keep internal scrolling and at least 45% of short-landscape height for the globe; no panel covers the globe.
- Version-1 authored packs use integer content revisions. Exact revision/scoring mismatch preserves old progress and requires an explicit restart. Scoring is local learning-only: 100 points per correct answer, one deduction per revealed hint, zero-floor; no time bonus or ranked claim. Accuracy and active elapsed time break personal-best ties. This replaces speculative difficulty multipliers/remaining-hint bonuses until a separately versioned scoring model is specified.
- Sources carry publisher, accessed date and a publication date or explicit undated value. Route text and named locations provide non-canvas meaning. Comparison tasks display authored sourced measurements, never guessed metrics from catalog fields. Launch review is agent editorial/source/schema review; independent human review is a release gate and must not be implied by the UI.
- Account-owned expedition progress is local to this device and segregated from guest progress. Cloud expedition sync is not part of the existing quiz/discovery RPCs; do not enqueue or imply uploaded stamps. Passport must label the stamp source honestly.
- Preflight for these decisions: no new accent/font/radius; no marketing/card grid; one current task/action; documented fallback, storage/conflict/version/offline states; native labelled controls, focus, touch targets and static motion. Scores consistency4/restraint4/hierarchy3/accessibility3/state3/copy3/distinctiveness3/motion4 = 27/32. Source/content and implementation/browser checks remain evidence gates, not automatic approval.

Target agent: `nextjs-senior-engineer`.

Implement exactly this spec. Theme Radix/shadcn components with the locked tokens in `DESIGN.md`; do not redesign or re-implement their primitives. Build the expedition content schema and runner before authoring pack-specific presentation. Reuse generic legacy route/camera techniques only behind `GlobeEngine`; do not port Bird Migration, GBIF clients, species caches, or bird-specific UI into production.

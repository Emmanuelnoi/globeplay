# Sprint 7 — World Expeditions

## Foundation checkpoint

- Strict version-1 Zod contracts cover five task types, canonical country IDs, sources, camera targets, ordered routes, hints, stamps, and bounded offline asset manifests.
- Repository loads packs on demand, isolates errors, retries failed loads, and refuses unreviewed content or silent content-version upgrades. Completion identity includes owner, pack ID, and content version.
- Authoring check: `pnpm expeditions:validate pack.json`; release check: add `--release`. These validate structure, not the truth of facts or whether a human review actually occurred.
- Tests use synthetic content only. No launch packs are marked production-ready.
- Verified on 2026-10-03: 505 tests across 72 files, lint, type checking, production build, and changed-code formatting passed. The authoring CLI correctly rejected a non-pack JSON file. Browser acceptance is not claimed for this non-UI checkpoint.

Still to implement: asset-cache integration and integrity verification, prerequisite catalog/cycle checks, RouteLayer, Library, Runner, durable checkpoints, accessibility/offline browser acceptance, and the five sourced and reviewed launch packs. The UI is unchanged at this checkpoint.

Sprint 6 live deletion acceptance and provider/Angular browser checks remain open release gates. The operator has since installed and verified the database deletion gate; local feature configuration is operator-managed.

## Task and journey core checkpoint (2026-10-04)

- Added typed task dispatch for locate, choices, ordering, comparison and route clues. Invalid answers/hints are rejected; each hint is charged once with a zero-point floor.
- Pure journey transitions prevent duplicate submission, retain explicit feedback before continuation, and resume at the next incomplete stop. Restore validates owner, exact content/scoring version and ordered answers, recomputing scores rather than trusting saved totals.
- This is not yet a durable Runner: IndexedDB saves, active-hint persistence, final scoring/content review, stamp awards, route rendering and UI remain outstanding. Synthetic tests are not production launch packs.
- Account entry now uses the existing header action across desktop and narrow viewports, removing the obscured rail duplicate. Live deletion safeguards remain untested; the operator installed and verified the database gate, not a successful deletion.
- Verified: 512 tests across 73 files, lint, type checking, production build and changed-code formatting passed. Interactive signed-in browser/deletion acceptance is not claimed.
- Four focused desktop/mobile Chromium browser cases passed for Account entry visibility (390/768/1306px, short height, CSS 200% zoom), keyboard activation, dialog focus restoration and persistent globe. These automated anonymous checks are not live deletion acceptance.

## Library, Runner and local progress (2026-10-05)

- Five lazy-loaded launch packs contain 30 sourced stops and all five task types. The release validator checks source metadata, fallback/route descriptions, scoring, prerequisite cycles and declared asset integrity. Agent editorial review is complete; independent human source/geopolitical approval remains a release gate.
- The bounded, non-overlay expedition dock hosts previews, stories, keyboard-accessible tasks, explicit feedback and expandable results. Route markers and great-circle travel are engine-owned, cancelable and static under reduced motion.
- IndexedDB checkpoints retain hints, feedback and active elapsed time. Exact owner/content/scoring versions and atomic revisions prevent stale-tab overwrites; personal bests and lineage stamps commit with completion. Account expedition history remains local to this device, not cloud synced.
- Device recovery includes expedition checkpoints/stamps atomically, excludes account-owned records and preserves unsupported device formats rather than silently losing them. Active or unsaved journeys block worker reloads.
- Final verification: 557 tests across 82 files, lint, type checking, production build, changed-code formatting and the five-pack release validator passed. Ten targeted desktop/mobile Chromium checks passed for Account entry, all five pack completions, persisted hints/feedback, mode changes with one canvas, accessibility scans, reduced-motion/non-WebGL controls and first expedition use offline after a warm download. Final stamp artwork also passed five rendering tests and the rebuilt production bundle.
- Desktop and mobile screenshots were inspected. The dock stays non-overlay and bounded; compact mobile chrome makes the current stop visible. Live signed-in cancellation/deletion acceptance, independent human content approval and human screen-reader review remain deferred; no live database changes, deletion, commit or push were performed. Sprint 8 has not started.

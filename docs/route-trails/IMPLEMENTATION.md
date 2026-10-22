# Route trails — implementation handoff

Updated: 2026-10-21. Branch: `feat/expedition-route-trails`. Stacked on `feat/discovery-globe` (PR #32).

Review: [draft PR #33](https://github.com/Emmanuelnoi/globeplay/pull/33). Independent review is pending.

## Behavior and authority

All five bundled expeditions now project one validated current-run prefix into the scene and textual itinerary. First-question geography is empty. Each evaluated answer, including an incorrect one, adds its place; a leg appears only after both endpoints have been evaluated. Answering the next question retains completed geometry without an exact unanswered marker. Results retain the complete path, and replay clears it.

The scene command contains only revealed IDs/coordinates, explicit completed legs, an optional current revealed locator and ordinal progress. It never receives the remainder of the catalog route. The existing authorized aircraft command remains separate, acknowledged by an opaque flight ID. Owner, pack/content/scoring version and run scope prevent cross-run reconciliation; leased publication rejects stale publishers and cleanup.

The preview, runner and results share a ruled itinerary disclosure. Unknown places have unnamed Current/Upcoming rows. Only validated revealed places receive names and existing runner review buttons. The accessible route description names the revealed prefix. Summary-only progress, incompatible checkpoints and another owner's checkpoint cannot supply names. WebGL failure leaves this text workflow available. No persistence schema, scoring, stamp or synchronization behavior changed. Daily Challenge's shared route adapter now publishes the same explicit revealed-only shape.

## Scene and lifecycle

The engine owns static solid blue great-circle legs, endpoint markers and the current feedback locator. Date-line, coincident and near/exact antipodal interpolation remain finite and above the Earth, including low-tier chord midpoints. Low tier uses 24 arc segments; other tiers use 48. All objects retain depth testing, so the Earth occludes the far side. The locator surrounds existing miniature footprints. Route geometry has no raycast targets.

Equivalent command delivery reuses buffers/materials; ordinal/flight metadata does not rebuild them. Replacement and teardown release unique resources once. A coincident aircraft leg temporarily hides the static counterpart without reallocating it. Fresh feedback may request the existing one-shot camera travel. Restored prefixes and reduced motion place the camera statically; owner/mode changes clear even during context recovery. Context loss and backgrounding settle camera motion, and the existing scheduler returns to idle.

## Verification

- Full Vitest suite: 761 tests passed across 113 files. Coverage includes every bundled pack's revealed projection, invalid owner/version/attempt data, incorrect feedback, restored feedback, replay, stale leases, current-command recovery, date-line/antipodal math, resource disposal, picking exclusion, capability tiers and aircraft overlap.
- ESLint, standalone TypeScript, Prettier, whitespace and all five reviewed catalog validations passed.
- Production build passed compilation, TypeScript and all 25 pages with `pnpm exec next build --webpack`. Offline-worker generation passed separately. The project's default Turbopack build configuration is unchanged.
- All three Route trails scenarios passed in desktop and mobile Chromium (six cases). They cover unnamed preview/first-question rows, incorrect feedback, successive leg counts, accessible review buttons, refresh, actual WebGL loss/restoration, country picking through the route, full results, replay and mode cleanup, a single canvas, no page errors and return to idle. Short landscape/reduced motion retains keyboard operation, and unavailable WebGL retains the revealed-only text description. Axe reported no itinerary violations. The final layout run also asserts full itinerary width inside the runner header.
- The existing 18 desktop/mobile flight scenarios passed across runs, including all six Wonders flights, suspended travel, camera release, skip/reload/context loss, mode exit and instant/reduced-motion behavior. Instant continuation retains completed stops/legs while releasing the three feedback-locator geometries before the unanswered question.
- Production browser commands: `pnpm exec playwright test e2e/route-trails.spec.ts --project=chromium --project=mobile-chromium`; flight coverage used `e2e/flight-pilot.spec.ts e2e/flight-rollout.spec.ts` in both projects, with the updated instant-comparison case rerun alongside route cases using `--grep 'route prefixes|short landscape|revealed-only itinerary|instant comparison'`.

Screenshots: [desktop partial route](desktop-two-stops.png), [desktop complete route](desktop-complete-route.png), [mobile partial route](mobile-two-stops.png), [mobile complete route](mobile-complete-route.png), [short landscape](short-landscape.png), [aircraft with the completed prefix](desktop-flight.png). The complete-route view also shows front-side legs disappearing at the Earth's horizon. Mobile captures use browser emulation.

Resource samples from [desktop](desktop-flight-performance.json) and [mobile emulation](mobile-flight-performance.json) both return from 39 in-flight geometries to 35 afterward, with three textures throughout. Frame intervals are headless local measurements, not physical-device performance validation.

## Remaining review and next step

Independent review, physical-phone performance, real Safari and manual assistive-technology validation remain pending. Browser mobile emulation is not physical-device evidence. The next concept is [Arrival moment](../../.ulpi/design/globe-concepts/04-arrival-moment.md). Keep stacked PR bases while predecessor PRs remain unmerged; do not merge merely to proceed.

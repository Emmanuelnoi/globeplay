# Wonders flight rollout

Sequence update (2026-10-27): flights now reveal a location only after its own
answer is saved. Continue shows the next unanswered question without travel.
The historical rollout below predates that change; see
[answer-before-travel acceptance](../testing/EXPEDITION_ANSWER_BEFORE_TRAVEL.md).

Date: 2026-10-14. Requested after the question-quality pass.

## Scope and behavior

All six adjacent Wonders of the World legs now support flight:

1. Petra → Taj Mahal
2. Taj Mahal → Great Wall
3. Great Wall → Great Barrier Reef
4. Great Barrier Reef → Serengeti
5. Serengeti → Iguazú
6. Iguazú → Machu Picchu

Every flight lasts four seconds and shows the correct destination, remaining
great-circle distance, and illustrative time at 850 km/h. Labels use landmark
names without the country suffix, preserving the question-first learning flow.
The final stop still opens results. Other packs do not acquire flights.

The pilot's save-before-flight, skip, reduced-motion, WebGL fallback, hidden-tab
pause, camera release, context-loss handling, reload/resume and cleanup remain.
`travel=instant` still bypasses flight presentation. There is no content-version,
scoring, storage or account migration for this rollout.

## Aircraft

The procedural jet replaces the cylinder/cone and flat triangle silhouette:

- Rounded tapered fuselage, swept solid wings, horizontal tail and vertical fin.
- Twin under-wing engine nacelles with dark intakes.
- Cockpit glazing, passenger windows, and blue winglets/tail.
- Lit materials using the existing globe scene lights.

The aircraft is merged into three meshes by material: airframe, blue livery,
and dark glazing/intakes. The isolated preview renders 1,948 triangles in three
draw calls; the trail adds one draw call during flight. There are no downloaded
models, authored textures, additional lights or new dependencies. Geometry is
built once per flight and released on exit, with no per-frame geometry creation.
The old plane also used three meshes; the main added cost is geometry and lit
material shading, not more draw calls. These counts do not establish device FPS.

![New procedural aircraft](results/rollout/aircraft-preview.png)

## Verification

The production build and 31 focused unit/component tests pass. Checks cover all
eligible leg indices, exclusion of other packs and invalid indices, surface
distance, orientation, arrival, timing and single disposal of owned resources.
Lint, TypeScript and formatting checks also pass. Final production build:
`ZkAfg8wqEVinpmhXY7PBd`.

The first eight browser recovery checks passed on desktop and mobile Chromium:
arrival with pause/camera release/resource disposal, skip and reload, reduced
motion/instant mode, and WebGL context loss. The initial all-legs desktop test
outlived the four-second flight before asserting hidden question controls; the
test now pauses during inspection, then resumes to verify arrival. The mobile
all-legs run passed before that test-only adjustment.

On the final build, all four final browser checks pass: complete six-flight
journeys and aircraft pause/camera/resource checks on both desktop and mobile.
Every destination question receives focus after arrival; all seven answers can
be submitted and the last stop opens results without starting another flight.
The isolated aircraft preview was re-rendered after correcting mirrored-wing
lighting. The saved globe screenshots and JSON reports use this final build.

Diagnostics and screenshots are stored in [results/rollout](results/rollout).
Headless timing is not a physical-device benchmark and does not establish smooth
performance. The renderer resource check confirms that the four flight geometries
(three aircraft batches plus trail) are released; texture count stays at baseline.

## Remaining evaluation

This rollout is a requested experience change, not proof of a learning benefit.
Six flights add up to 24 seconds to a full run when none are skipped. Observe skip
frequency, learner comprehension and physical-phone smoothness before increasing
animation duration or expanding into other packs. Earlier headless pilot timing
reports do not measure this revised aircraft.

## Visible travel preference — 2026-10-15

The expedition library and route preview now expose **Wonders travel**, with
Animated travel and Instant travel choices. Save & exit returns learners to the
library to change the setting during a journey. The control is kept out of the
question and flight panels to preserve their space and focus.

The choice uses the existing device settings repository. Missing values default
to animated; the optional `expeditionTravel` field accepts only `animated` or
`instant`. Saves merge dock-collapse preferences and preserve edits made before
hydration. Storage failures retain the in-memory choice and show that it could
not be saved. This is a device preference, not account sync.

Reduced motion still takes precedence. `travel=instant` remains a session
override; changing the visible choice removes that override from the URL and
saves the chosen value. Subsequent legs use the current preference.

Validation: 53 focused storage/preference/workbench tests, lint, and production
build `UnS-5yF-evUv-syegvlV0` pass. Browser checks exercise persisted choices,
instant transitions, re-enabled animation and URL override replacement on desktop
and mobile. Real learner sessions require participants; the
[session pack](../learner-sessions/README.md) contains the run plan and blank records.

All four desktop/mobile preference browser checks pass on the final build. The
compact mobile layout was visually inspected; [screenshots](results/preferences)
retain the visible selector and route-preview placement.

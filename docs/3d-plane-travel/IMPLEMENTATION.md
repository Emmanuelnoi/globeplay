# Implementation and experience

Historical one-leg pilot specification. The [2026-10-14 rollout](ROLLOUT.md)
extends eligibility to all Wonders legs and replaces the original aircraft.
The recovery and accessibility contract below still applies.

## Contract

After answering stop 4 (Great Barrier Reef), the feedback action becomes
“Fly to Serengeti”. It commits the existing continue operation first. Only a
successful save starts presentation. The destination question stays hidden
until arrival or Skip travel. Refresh opens the saved destination without
replaying flight. The final stop still opens results normally.

Four seconds compress approximately 12,326 km. Estimated flying time assumes
850 km/h (about 14 h 30 min) and is explicitly illustrative, not an itinerary.
Distance uses the surface great circle; visual altitude does not increase it.

## Architecture

- Framework-neutral pilot module restricts eligibility to Wonders reef →
  serengeti; separate serializable, ephemeral Zustand flight intent/status.
- GlobeStage bridges intent, progress and terminal reports to GlobeEngine.
- GlobeFlightLayer owns a simple geometry aircraft and preallocated trail in
  earthGroup. Reuses geographic axes and great-circle interpolation.
- GlobeEngine drives motion from its demand-render loop, throttles display
  callbacks to four per second and coordinates camera follow with OrbitControls.
- Dragging releases camera follow while flight continues. Skip settles at the
  destination. No model, texture, render target, analytics or storage migration.
- Completion/cancellation disposes pilot GPU resources. The next route remains.

## States and recovery

Departing (first 15%) → flying → arriving (last 15%) → next question.
The flight clock pauses when document rendering is suspended. Context loss
ends presentation safely at the committed destination. Mode/pack/owner changes
clear temporary intent; callbacks identify the flight so stale updates cannot
finish a newer one. Reduced motion or unavailable WebGL opens the destination
without animated flight. Skip remains available while initialization is pending.

## UI and accessibility

Use the existing locked Nocturne tokens, Manrope text, mono measurements,
Lucide plane icon, bordered dock composition and existing Button primitive.
The compact travel view replaces the question within the dock, retaining globe
space on mobile. Announce departure once; do not announce counters every frame.
Focus Skip travel at departure and the destination heading on arrival. All
learning remains accessible without canvas. The collapse control is disabled during the four-second pilot so Skip travel
stays available; other navigation can still end presentation safely.

## Deliberately deferred

Additional legs, replay, cumulative distance, detailed GLB assets, flight audio,
follow reattachment and remote telemetry. Expedition active-time accounting
pauses during travel and resumes when the challenge returns.

## Comparison and rollback

`travel=instant` keeps the original next-stop action and camera transition for
this session. Reload after changing the parameter. For a code rollback, disable
the `createFlightPilot` call in the continuation handler; no progress migration
or content/scoring version change is required. The plane has no asset download,
and production country-picking behavior remains unchanged.

Diagnostics are inspection data on the canvas, not a learner-facing debug panel.
The report's `after.geometries` and `after.textures` are read after disposal;
`after.drawCalls` still describes the last submitted frame (which may include
the plane). Use the baseline and settled renderer measurements for idle draw
comparisons. A zero sample count means no animated frames were measured.

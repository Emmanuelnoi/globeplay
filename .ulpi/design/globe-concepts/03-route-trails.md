# 3. Expedition route trails

Bind to [DESIGN.md](../DESIGN.md) and [shared rules](README.md). Builds on concepts 1–2.

Implementation: [draft PR #33](https://github.com/Emmanuelnoi/globeplay/pull/33) on `feat/expedition-route-trails`, stacked on `feat/discovery-globe`. See [the implementation and validation handoff](../../../docs/route-trails/IMPLEMENTATION.md). Independent review and physical-phone validation remain pending.

> Every screen must read as the same product if placed side by side.

Design read: the learner's completed path becomes a quiet geographic record, with the active revealed place carrying the orbital locator.

## State contract

Replace implicit active-index inference with an explicit serializable presentation: completed/revealed stop IDs and legs, optional current revealed locator, plus total/current ordinal for text. The scene receives only authorized coordinates. A completed leg requires both endpoints already answered/revealed. Feedback adds the answered endpoint and its connecting leg. Results show all legs. In a new answering phase do not draw a leg to the unanswered location or display its exact marker. Active-question progress says “Stop 3 of 7” without revealing the target. During authorized existing flights the flight layer owns its trajectory; do not introduce additional destination clues.

Future stops are concealed in geography, not merely low opacity. The textual itinerary may show muted unnamed “Upcoming stop” entries/ordinals. Do not send future coordinates to visible SVG previews, tooltip names or screen-reader labels. This supersedes the older expedition spec's dashed upcoming geographic legs. Existing clues explicitly authored for a task remain unchanged.

## Components

Extend `GlobeRouteCommand` and engine-owned `GlobeRouteLayer` with explicit visible states. Completed arcs are static solid thin muted-blue curves above the surface; the most recently revealed/current feedback destination uses the blue crosshair and a stronger endpoint. Avoid duplicate coincident arcs with aircraft trails; no marching dashes, pulses or looping animation. Great-circle interpolation handles date line crossings, coincident points and nearly antipodal points without NaNs or through-Earth paths. Use existing flight math when suitable.

`RouteItinerary` is a ruled ordered list in the existing expedition disclosure, with Completed/Current/Upcoming text in addition to marker shape. It is informative unless existing completed-stop review is supported; never create fake clickable rows. A short accessible route description covers visible legs only. Do not add a second panel just to show the same information.

## States, lifecycle and access

Zero or one revealed stop has no leg; show normal stop progress. Partial run shows its validated revealed prefix. Restored run, incorrect answers and feedback behave exactly like correct answers for path visibility. Replay clears current-run trail; Explore discovery models do not imply an expedition route. Missing/WebGL-failed scene retains text itinerary; offline needs no service. Mode/owner/content change clears command, and context recovery rehydrates the latest state without reanimation.

Scene is noninteractive and never intercepts country picking. All meaning has text, existing contrast/focus rules apply, and no new keyboard controls are required. Reduced motion produces the same static geometry. Dispose old buffers/materials and return scheduler to idle. Mobile uses fewer interpolation segments while retaining smooth short arcs and globe readability.

## Acceptance and handoff

- Assert first question has no route clue, first feedback has one marker/no arc, second feedback has one arc, results have complete path.
- Assert current unanswered/future coordinates and labels are absent from geographic rendering and accessible itinerary; prior completed places remain visible.
- Test date line, identical and near-antipodal coordinates, replay, owner switch, restored feedback, stale cleanup and context recovery.
- Browser-check visibility, far-side occlusion, aircraft overlap, no picking regression and static reduced-motion rendering. Run shared checks.

Preflight: inherited 29/32. Revision: concealed future geography replaces faint future trails because opacity still exposes quiz answers. No new visual tokens. Handoff to `nextjs-senior-engineer`; implement exactly with existing components and engine boundary.

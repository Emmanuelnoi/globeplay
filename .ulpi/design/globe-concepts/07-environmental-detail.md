# 7. Restrained environmental detail

Bind to [DESIGN.md](../DESIGN.md) and [shared rules](README.md). Implement last so detail supports the completed teaching features.

> Every screen must read as the same product if placed side by side.

Design read: a little material depth gives the night atlas presence, while readable countries and earned landmarks remain the subject.

## Scope and control

Add sparse cool-toned clouds, a subtle blue atmospheric rim and a bounded set of simplified mountain/forest silhouettes at appropriate close zoom. Use Nocturne's existing blue/cool neutral tokens, not pink clouds, auroras, bloom, weather simulation or a replacement Earth texture. Label any user-facing description “Illustrative scenery”; these shapes are neither live weather nor authoritative land-cover data.

One “Scenery” control in existing globe settings offers Auto/Off (optionally a clear static On only if needed). Auto uses existing capability tiers and runtime lifecycle; no new device-fingerprint subsystem. Persist preference locally, independently of owner/progress. User Off removes every new scenery effect and remains honored after context recovery. Decorative overlays are disabled during active unanswered quizzes/expeditions if they might imply destinations/biomes; keep the neutral atmosphere only when it cannot affect task information.

## Rendering budget

| Tier | Atmosphere | Clouds | Terrain silhouettes |
|---|---|---|---|
| low | Simple static rim or omitted if cost is material | Off | Off |
| balanced | One simple rim shell | At most 8 small static clusters | At most 12 close-view instances combined |
| high | Same shell | At most 12 small static clusters | At most 24 close-view instances combined |

Static clouds are intentional: do not keep the renderer awake merely to drift decorations. Existing camera movement supplies parallax. No shadows, postprocessing or per-frame allocations; prefer shared low-poly geometry and instancing. Use stable placement, not new random geometry each render. Atmospheric shell must not wash out country boundaries. Terrain appears only near appropriate zoom and approximate known locations; do not scatter mountains/trees over oceans. A few bundled illustrative locations suffice, with no implied comprehensive coverage.

`GlobeEnvironmentLayer` is engine-owned, non-pickable and receives capability tier, visibility preference, effective mode/assessment visibility and zoom. It must coexist with landmarks without overlap/obstruction: prioritize landmark clear space and hide nearby decorative instances if necessary. Depth and far-side occlusion remain correct. Toggle/zoom changes invalidate only required frames; do not create a second RAF loop. Context recovery recreates exactly one layer; disposal releases all owned resources and listeners.

## States and access

Auto/Off are ordinary labeled setting controls using existing primitives; no loading dialog or progress panel. If geometry cannot initialize, silently omit decoration while keeping control state honest via a short “Scenery unavailable” status only if user opens settings. WebGL unavailable uses existing fallback. Offline needs no new network. Corrupt stored preference defaults to Auto. Reduced motion is fully static and does not introduce camera/particle motion; background tabs suspend as today.

Decorative scene elements are excluded from accessible naming and hit testing. They convey no required learning information, so no duplicate screen-reader descriptions are needed. Settings have keyboard focus, text labels and 44px desktop/48px touch targets; no extra HUD or mobile obstruction.

## Acceptance and handoff

- Test exact capability caps, Auto/Off persistence, malformed preference, zoom visibility, assessment suppression and current preference after recovery.
- Verify all decorative meshes are excluded from picking, no permanent RAF while idle, deterministic placement and zero retained resources after repeated toggle/dispose/recovery cycles.
- Browser-check high/balanced/low mocked capability paths, close/far zoom, selected-country boundaries, landmarks/trails together, reduced motion and no-WebGL fallback.
- Compare renderer counts/frame samples against baseline on available desktop/mobile emulation; report physical-phone performance as unverified unless actually tested. Reduce/omit effects if measured regression is material.
- Run shared regression tests and production build before final PR.

Preflight: inherited 29/32. Revision: static sparse clouds meet the spatial goal without introducing continuous animation or violating idle-render scheduling. Zero new palette/font/radius families, no hidden informational dependency. Target `nextjs-senior-engineer`; implement exactly with existing tokens, capability detector, scheduler and resource lifecycle.

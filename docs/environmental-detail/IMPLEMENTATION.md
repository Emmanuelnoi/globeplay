# Environmental detail — implementation handoff

Updated: 2026-10-23. Branch: `feat/environmental-detail`, stacked on `feat/build-your-journey` (PR #36).

Review: [draft PR #37](https://github.com/Emmanuelnoi/globeplay/pull/37). Independent approval remains pending.

Remote CI is blocked by the repository's GitHub Actions budget. [Feature run 39995803836](https://github.com/Emmanuelnoi/globeplay/actions/runs/39995803836) started no job steps; GitHub reports: “The job was not started because an Actions budget is preventing further use.” Restore the Actions budget, then rerun the latest PR checks. Local validation below is complete; no billing setting was changed.

## Behavior

Explore includes one Scenery disclosure in the existing globe controls. Auto adds sparse static cool-blue clouds, a subtle atmospheric rim and simplified mountain/forest silhouettes near close zoom. Off removes every scenery resource. The open settings panel uses a viewport-level portal, clamped to short and narrow screens, so the learning dock cannot cover its controls. It closes with its Close button, Escape, outside interaction or focus leaving the panel; explicit dismissal returns focus to the summary. Auto/Off remain ordinary labeled radio controls.

The visible description says “Illustrative scenery” and explains that the shapes are neither live weather nor authoritative land-cover data. The authored locations are intentionally sparse; see [sources and coordinate provenance](SOURCES.md). All 24 terrain positions, including cluster offsets, are checked against the bundled land polygons. No image, texture, remote API or runtime data request was added.

All scenery is omitted outside Explore, including quiz, expedition and rankings modes. The local preference is retained. This prevents scenery from supplying hints about unanswered destinations. Existing earned landmarks have priority: clouds and terrain clusters within 12 angular degrees of any published landmark are omitted. Selected-country picking, geography layers, routes and earned landmarks retain their existing behavior.

## Budget and ownership

| Capability tier | Rim shells | Static cloud clusters | Close-view terrain instances |
| --- | ---: | ---: | ---: |
| Low | 0 | 0 | 0 |
| Balanced | 1 | Up to 8 | Up to 12 combined |
| High | 1 | Up to 12 | Up to 24 combined |

Each cloud cluster has three low-poly instanced lobes. Mountains and forests use two instanced cone meshes and a shared material. The shell has 32×16 segments; cloud spheres have 6×4 segments. Scenery adds at most four drawn meshes, four geometries and no textures. Landmark clear space can reduce these counts further. The legacy always-on atmosphere was replaced, avoiding duplicate shells and ensuring Off removes the rim too.

React publishes only a serializable preference/visibility command. `GlobeEnvironmentLayer` owns its Three.js objects inside the existing engine. It uses the existing capability tier, render scheduler and context lifecycle. Geometry is deterministic, non-pickable, depth-tested, and does not write depth. There are no new animation frames, shadows, particles, postprocessing or moving clouds. Zoom changes visibility only; they allocate no new scenery objects. Terrain appears when camera distance reaches the existing close-view range, normalized for the engine's mobile minimum distance.

Off, mode exit and engine disposal release geometry, materials and instance buffers exactly once. Repeated Auto commands retain one layer. Three.js context restoration retains that one current layer; current Off commands release it during recovery. Failed initialization releases partial resources and omits decoration. “Scenery unavailable” appears only inside open settings. No-WebGL keeps the existing text fallback and usable preference controls.

## Persistence and data boundaries

`globeplay-scenery-v1` stores only `{ "version": 1, "scenery": "auto" | "off" }` in localStorage. It is independent of owner identity, scores, stamps, discoveries, IndexedDB progress and cloud sync. Corrupt or unsupported preferences default to Auto. Storage denial retains a usable in-memory setting and explains that it applies for this visit. Storage events refresh preferences without echo writes; subscriptions and listeners are removed on unmount.

## Validation

The full unit/component suite passed 829 tests across 127 files with two workers. Coverage includes exact tier caps, deterministic land placement, non-pickability, zoom and landmark exclusions, geometry/material/instance-buffer disposal, failed initialization, preference corruption/storage denial/no-echo refresh, setting labels/Escape/focus, and current preference/mode replay at the stage boundary. ESLint, full-project Prettier, standalone TypeScript and the default Turbopack production build passed. The build generated all 25 pages and an offline worker covering 340 build files plus four map assets.

The scenery suite passed all 15 applicable desktop/mobile Chromium scenarios and all 12 applicable desktop/emulated-iPhone WebKit scenarios. The three explicit capability mocks run only in desktop Chromium; they are intentionally skipped in other projects. Browser checks exercise close/far zoom, country picking, repeated toggle resource bounds, idle rendering, Off during actual WebGL context loss/recovery, reload, assessment suppression, no-WebGL/storage denial, reduced motion, 740px short landscape, 195px enlarged reflow with actual pointer selection of both radios, earned landmarks plus a custom route, and bundled offline operation. Axe found no violations in the opened settings.

Visual inspection exposed a dock stacking issue at 195px that bounds-only assertions missed. The viewport portal fixes the obstruction, and the revised test switches both options by pointer. One later iPhone WebKit measurement failed because its helper left the popover covering the zoom control; explicitly closing it before sampling produced a passing recovery rerun without a runtime change. WebKit offline persistence is verified with an online reload followed by network-blocked in-tab operation, following the existing harness limitation; this does not establish real Safari offline navigation.

A final 22-case desktop/mobile Chromium regression batch passed, covering Geography layers' four-layer lifecycle and feedback, revealed-only route secrecy/context recovery, evaluated-only Wonders landmarks, three-country custom-journey restoration/progress isolation, reduced-motion short landscape, and the final scenery recovery/settings measurements. The portal Escape/focus test also passed after strengthening its event target to the portaled radio itself.

Desktop Chromium close-view measurements compare Off with Auto at the same view. Each median uses six CPU render-dispatch samples after two warm-up zoom actions. Three repeated Off/Auto cycles return to the baseline geometry count. The low-poly reduction keeps the supported-tier cost bounded:

| Mocked desktop tier | Median ms, Off → Auto | Geometries | Textures | Draw calls | Triangles |
| --- | --- | --- | --- | --- | --- |
| Low | 0.9 → 0.8 | 18 → 18 | 3 → 3 | 18 → 18 | 3,040 → 3,040 |
| Balanced | 0.7 → 0.9 | 18 → 22 | 3 → 3 | 18 → 22 | 6,832 → 8,764 |
| High | 0.8 → 0.8 | 18 → 22 | 3 → 3 | 18 → 22 | 12,160 → 14,632 |

Raw values: [renderer budgets](renderer-budgets.json). Screenshots: [high](high-close.png), [balanced](balanced-close.png), [low](low-close.png), [mobile Off settings](mobile-off-settings.png), [mobile enlarged reflow](mobile-enlarged-reflow.png), and earned-landmark/route coexistence on [desktop](desktop-landmarks-trail.png) and [mobile](mobile-landmarks-trail.png).

The final recovery flow also compares Off/Auto in each browser project; [raw recovery measurements](recovery-renderer-budgets.json) record the view's actual tier and counts. Mobile Chromium (balanced) measured 0.8 → 0.7ms and emulated iPhone WebKit (balanced) 1 → 1ms; each added four geometries/four draw calls, 1,932 triangles and zero textures. Desktop recovery sampled a farther view with terrain omitted: Chromium measured 1.1 → 0.8ms and WebKit 1 → 2ms, each with two additional drawn geometries. WebKit's integer-millisecond samples are coarse. These small samples establish bounded resources and absence of a persistent loop, not a statistically established performance improvement or regression.

The feature is developed and validated in an isolated checkout at `/private/tmp/globeplay-environmental-detail`. Concurrent compact-workbench and security edits in the original workspace are excluded. No predecessor PR was merged to proceed.

Implementing-agent acceptance review does not replace independent approval. Physical-phone performance, real Safari, actual browser zoom and manual assistive-technology testing remain unverified. Mobile browser projects use emulation; the 195px viewport models enlarged reflow. Frame measurements are small samples of the existing CPU render-dispatch diagnostic, not GPU timings or a physical-device benchmark.

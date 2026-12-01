# Geography layers — implementation handoff

Updated: 2026-10-22. Branch: `feat/geography-layers`. Stacked on `feat/expedition-arrival-moment` (draft PR #34).

Review: [PR #35](https://github.com/Emmanuelnoi/globeplay/pull/35). Implementation acceptance review is complete; independent approval remains pending.

## Behavior

Explore has one Geography layers disclosure with four native checkboxes, all off by default: Equator, Climate zones, Time zones and Mountain ranges. Each selected layer has a description, complete table and source links in one active-layer legend inside the existing bounded dock. Clear layers removes the legend and returns keyboard focus to the first checkbox. The disclosure reports the number of active flags when collapsed. No primary navigation item or canvas was added.

The equator is a solid 0° reference. Climate uses low-opacity latitude bands with dashed rounded tropic/polar boundaries, explicitly labeled “Broad latitude zones.” Time uses fine meridians bounding idealized 15° bands and UTC-style teaching offsets, explicitly labeled “Illustrative solar-time bands.” The 180° band is split into UTC−12 and UTC+12 halves with an adjacent-date explanation. Mountain ranges use four named schematic polylines: Andes, Rockies, Himalayas and Alps. See [source and modeling notes](SOURCES.md).

Every table stays available without WebGL. Layer data uses independent bundled imports with loading, failure and Retry states; a failed layer cannot disable other checkboxes or tables. Offline preparation already includes all build chunks, including the four layer modules. No geography service or live-clock API is used.

## Assessment boundaries and persistence

The engine receives enabled, validated layer data only in Explore. Every other mode receives an empty effective set, including during context recovery. Explore selections survive these transitions. Unanswered quizzes and expedition tasks explain that layers are hidden until after answering.

Climate Lines and Time Zone Chase offer Explore layers in saved feedback, stop review and results. The action adds the appropriate flags to existing Explore preferences, expands the dock/disclosure and focuses its toggle. It goes through the existing mode-navigation guard; an unsaved checkpoint blocks navigation and does not change the flags. Climate opens Equator and Climate zones; Time opens Time zones.

Only `{ version: 1, selected: [...] }` is stored under `globeplay-geography-layers-v1`. Unknown flags and duplicates are dropped while valid flags survive. Malformed envelopes reset to all off; denied storage keeps the controls usable for the visit. Cross-tab refresh does not echo storage writes. No progress, answer, score, discovery, stamp, owner or cloud-sync envelope is read or written by the layer store.

## Engine ownership

React sends serializable validated data through `setGeographyLayers`. `GlobeGeographyLayer` owns all Three.js geometry/materials and its decorative DOM labels. Lifted, depth-tested fills and lines render before country boundaries and selections, with depth writes disabled. Every overlay object has a no-op raycast. The existing country-picking path remains authoritative.

Unchanged layers retain their resources. Removal, mode changes and disposal release buffers, materials and label nodes. There are no overlay textures. Low tier caps labels at 22 across all four layers; balanced/high cap them at 28. Labels are camera-projected only when the existing engine renders, hide on the far side and outside the viewport, and suppress overlaps. Equator labels have eight candidate positions so narrow views retain a useful near-side label. The complete text stays in the table on every tier. The overlays add no animation, scheduler continuation condition or independent frame loop; normal and reduced-motion behavior are static.

## Verification

- Full Vitest suite: 792 tests passed across 118 files. New coverage checks finite coordinates, rounded latitude boundaries, Greenwich-centered solar bands/date split, malformed preferences, storage denial and cross-tab behavior, per-layer failure/retry, in-flight deselection, text fallback, focus, assessment suppression/recovery and resource ownership.
- Targeted tests passed after the final label/focus refinements. ESLint, Prettier, standalone TypeScript and whitespace checks passed. The final production webpack build passed compilation, TypeScript and all 25 pages; offline-worker generation passed separately. The project's default build configuration is unchanged.
- All seven Geography scenarios passed on desktop and mobile Chromium across runs: keyboard/touch toggles, all-layer rendering, real country picking through overlays, idle frames and repeated resource cleanup; mode suppression and unchanged expedition records; saved Climate/Time feedback navigation; reduced-motion short landscape; unavailable WebGL; independent chunk failure/retry; offline reload; and enlarged reflow. Axe reported no violations in the layer controls. The 195px CSS viewport models the reflow width of a 390px phone at 200% browser zoom, rather than claiming a physical-device zoom test.
- The regression batch passed all 26 cases: six Geography scenarios on each project, all six existing Discovery cases, all six Route trails cases and two natural Arrival flights while offline. The final six-case pass separately rechecked the refined equator label, offline behavior and enlarged reflow on both projects.

Screenshots: [desktop layers](desktop-all-layers.png), [mobile layers](mobile-all-layers.png), [short-landscape table](mobile-landscape-table.png), [desktop offline](desktop-offline.png), [mobile offline](mobile-offline.png), [WebGL fallback](mobile-webgl-fallback.png), [enlarged reflow](mobile-enlarged-reflow.png). All are local headless captures; the source links were checked on 21 October before the session crossed midnight.

## Review and next step

### Resume validation — 22 October 2026

PR #35's first CI run passed quality checks but failed two browser scenarios: the failed mountain-asset test on both Chromium projects and the expedition country-search viewport check on mobile. The asset test now keeps the outage active through automatic chunk-loader retries and restores it immediately before the explicit Retry action. The assessment-suppression notice now follows the task controls so the mobile country search remains in view.

Validation after these fixes: 793 tests passed across 119 files in the current workspace; ESLint, changed-file Prettier checks and standalone TypeScript passed. Both previously failing browser scenarios passed on desktop and mobile Chromium (four tests). A clean default Turbopack production build passed all 25 pages and generated the offline worker (343 build files and four map assets). Existing generated output had filesystem errors and was preserved under `/private/tmp/globeplay-next-backup-20261022` before rebuilding.

### Final acceptance review — 22 October 2026

Reviewed the bundled models, independent loading and retries, preference parsing and storage isolation, assessment suppression, guarded feedback navigation, overlay picking, resource disposal and render scheduling against the concept acceptance list. No further material implementation findings remain from this review. This was the implementing agent's acceptance review, not an independent approval.

The quality job and all three browser shards passed for `c0c77e4` in [CI run 39878986807](https://github.com/Emmanuelnoi/globeplay/actions/runs/39878986807). Shard 2 initially exhausted the 25-minute job deadline after browser installation took 16 minutes; rerunning that job passed without a workflow or product change.

Additional WebKit checks cover desktop and emulated iPhone. The readiness assertion now allows 30 seconds for cold globe startup. The offline scenario waits for a controlling service worker. Chromium still verifies a full offline reload. Playwright WebKit rejects offline main-document navigation before the worker handles it (both device-level offline and intercepted navigation were checked), so its scenario verifies persisted flags after an online reload, then mode restoration and unused layer loading with network requests blocked. This is not evidence of offline reload in real Safari.

Independent approval, physical-phone performance, real Safari and manual assistive-technology validation remain pending. Mobile Chromium and iPhone WebKit use emulation. These limits are carried into the PR review handoff. The next concept is [Build your journey](../../.ulpi/design/globe-concepts/06-build-your-journey.md). Keep stacked PR bases while predecessors remain open; none was merged to proceed.

# Build your journey — implementation handoff

Updated: 2026-10-23. Branch: `feat/build-your-journey`, stacked on `feat/geography-layers` (PR #35).

Review: [draft PR #36](https://github.com/Emmanuelnoi/globeplay/pull/36). Independent approval remains pending.

Remote CI is blocked by the repository's GitHub Actions budget: [run 39933044923](https://github.com/Emmanuelnoi/globeplay/actions/runs/39933044923) did not start any job steps. GitHub reports: “The job was not started because an Actions budget is preventing further use.” Restore the Actions budget, then rerun the latest PR checks. Local validation results below remain complete; no billing setting was changed.

## Behavior

Explore has one secondary Build your journey disclosure in its existing dock. Choose three to five distinct canonical countries through catalog search, reorder with named Up/Down actions, remove countries, and Start journey. Search stays usable at five stops while additions are disabled; selected results are explicitly identified. Removal moves focus to the nearest surviving action or the search field.

An active route shows the current country and catalog capital(s), three comparison rows (population in people, area in km², life expectancy in years), and the direct distance from the previous stop. Missing capitals and unsupported metrics have explicit unavailable text. A secondary data disclosure exposes reference coordinates, source caveats and the spherical-distance reference. Next stop and Finish journey advance locally. Summary lists countries and leg distances and sums those same rounded legs. Edit preserves countries/order; Start explicitly restarts at stop one. Start again restarts the existing route.

No expedition IDs, attempts, scores, ranked results, stamps, discoveries or cloud writes are produced. The custom journey never calls the country-discovery selection action. Existing primary navigation is unchanged. All content is usable without WebGL, with reduced motion and offline from the bundled catalog.

## Distance basis and sources

Coordinates are the unmodified `latitude`/`longitude` fields from the canonical country catalog, not capital coordinates. Tests verify every catalog reference is finite and in geographic bounds. Capital strings follow the catalog verbatim, including multiple-capital conventions. No geocoding or new country-coordinate dataset was introduced.

Distances use the haversine great-circle formula on a sphere with radius 6,371 km. This radius is supported by the [NASA Earth Fact Sheet](https://nssdc.gsfc.nasa.gov/planetary/factsheet/earthfact.html), checked 23 October 2026. Values are rounded to integer kilometres per leg, and the total sums those displayed rounded values. The visible labels say “Approximate distance between country reference points” and “Direct distances, not travel routes.” This does not model an ellipsoid, roads, flights or border crossings. Zero coordinates, coincident points, antipodes and the date line are covered.

## Persistence, identity and conflict handling

Each owner has a distinct `custom-journey:<owner>` row in the existing IndexedDB metadata store with kind `custom-journey`, schema version, ordered IDs, draft/active/complete phase, index, revision and update timestamp. Account identity is verified through the existing account hook; no automatic device/account transfer occurs. Identity verification/loading/error hides the previous owner's component and releases its scene lease. A keyed owner session keeps late loads/saves attached to their original owner and preserves unsaved in-memory work for that owner across mode/identity changes.

Every meaningful edit and advance saves through one serialized queue. Atomic compare-and-swap checks the entire prior metadata row, including malformed wrappers, before writing. Newer edits cannot be replaced by an older save completion. Corrupt or unsupported records salvage valid distinct canonical IDs into a draft with an explicit review message; an invalid active cursor never restores an active scene. Unknown owners do not supply draft IDs.

Storage failure keeps in-memory work, says it is unsaved and offers Retry. Unsaved custom journeys participate in the existing conditional reload/leave warning. BroadcastChannel and focus/visibility checks detect other-tab changes; atomic saves remain authoritative if notifications are unavailable. Conflicts retain the current route and offer Reload saved journey. Reload retains the superseded current countries as a recoverable draft; Restore recovered draft is explicit and uses the latest saved revision. No cross-tab state is silently adopted.

Account custom-journey metadata is excluded from device-progress exports through the existing account-metadata guard. The scored-progress recovery importer does not import custom journey rows; this feature's persistence guarantee is owner-scoped local saves and reload, not backup transfer or cloud sync.

## Scene boundary and lifecycle

React publishes only serializable route commands through a dedicated leased scene store. Explore receives the chosen route; other modes retain their existing commands. All chosen points/legs may be visible because they were selected by the learner. This does not change assessment secrecy for authored expeditions or quizzes.

Custom commands set `focusOnChange: false`. The engine cancels inherited authored-route camera tweens and never moves the camera merely because a custom record loaded, saved, recovered or reappeared in Explore. Explicit Start, Next and stop-selection events can focus a validated current-owner route point through `focusCountry`; this is instant and creates no animation loop. Wrong-owner, missing-stop and non-Explore focus requests are ignored. Mode changes, owner changes and Edit clear custom route geometry through the existing route-layer disposal path. Context recovery replays the current command without automatic focus. No canvas or renderer was added.

## Validation and review

The isolated full unit/component suite passed 812 tests across 123 files with one worker. An initial run alongside a production build timed out in existing database/expedition tests; the serial rerun passed without application changes. Coverage includes the distance basis/rounding, damaged records, all phases, missing/multiple capitals, invalid metrics, atomic stale-write rejection, independent owners, late owner loads, rapid edits, storage failure/retry, conflict recovery and no scored/outbox writes. Component tests verify immediate owner-display/scene clearing. Scene integration tests verify Explore-only commands and explicit owner-checked focus; the engine test verifies cancellation of inherited camera movement while retaining authored-route behavior.

The final isolated default Turbopack production build passed compilation, TypeScript and all 25 pages; offline-worker generation included 340 build files and four map assets. ESLint, full-project Prettier and standalone TypeScript passed. A 32-case desktop/mobile Chromium regression batch passed all custom-journey, Geography layers and Route trails scenarios. All 24 custom-journey scenarios passed across final desktop/mobile Chromium and desktop/emulated-iPhone WebKit runs. The first four-project run passed 22 cases; the storage-denial injection did not actually disable IndexedDB in WebKit. Switching to the repository's existing property-level override and asserting that storage is unavailable produced four passing cross-browser checks for that scenario. No product change was needed for that test-harness correction.

The browser scenarios cover three- and five-country completion; keyboard additions/reorder/start/advance; duplicate/sixth-country prevention; each-phase reload; unchanged scored/discovery/outbox records; mode cleanup and idle rendering; storage failure/retry; stale-tab reload/recovery; WebGL fallback and reduced-motion short landscape; offline data; corrupt-state repair; and enlarged reflow. Axe found no custom-journey violations in the completion flow. The 195px viewport models enlarged reflow rather than a physical-device zoom test.

Screenshots from the isolated feature: [desktop summary](desktop-summary.png), [mobile summary](mobile-summary.png), [desktop WebGL fallback](desktop-webgl-fallback.png), [mobile short-landscape fallback](mobile-webgl-fallback.png), [desktop enlarged reflow](desktop-enlarged-reflow.png), [mobile enlarged reflow](mobile-enlarged-reflow.png).

Concurrent compact-workbench and security work is excluded from this feature commit. Final feature validation uses an isolated checkout so those in-progress edits do not supply dependencies or alter the tested UI.

Implementing-agent acceptance review is complete; independent approval, physical-phone performance, real Safari and manual assistive-technology validation remain pending. Browser mobile projects use emulation. Playwright WebKit offline navigation uses the same documented harness limitation as Geography layers: persistence is checked with an online reload, followed by network-blocked in-tab operation, rather than claiming a real Safari offline reload.

The next concept is [Environmental detail](../../.ulpi/design/globe-concepts/07-environmental-detail.md). Keep stacked PR bases while predecessors remain open; none was merged to proceed.

# Arrival moment — implementation handoff

Updated: 2026-10-21. Branch: `feat/expedition-arrival-moment`. Stacked on `feat/expedition-route-trails` (PR #33).

Review: [draft PR #34](https://github.com/Emmanuelnoi/globeplay/pull/34). Independent review is pending.

## Behavior

The existing four-second flight's arriving phase says “Preparing next question.” Natural completion opens the saved question immediately and shows “Ready for the next stop” with an inline locator for one 180ms scale/opacity confirmation in the existing dock. The cue never blocks answering and never takes focus. It adds no geographic coordinates, model, camera flourish, modal or network dependency. Revealed landmarks and completed route geometry retain their existing authority.

The flight status announces only the next ordinal. The decorative confirmation is hidden from assistive technology; focus goes directly from Skip travel to the task heading, whose description includes the stop ordinal. Parent and child focus effects avoid focusing the same heading twice. Expiry does not refocus the task.

## Identity, save order and interruption

The existing flight store owns the transient cue. A committed command carries the same owner/pack/content/scoring/run scope used by route trails, plus the destination ordinal. Natural reports create one command-ID/run/stop-bound confirmation; repeated reports, old skip events and old timer cleanup cannot affect a newer flight. There is no persisted arrival state or second flight store. The timer clears on expiry, unmount, hidden visibility and reduced-motion changes. Wrong run/stop and expired deliveries cannot display the cue.

Checkpoint saving still precedes departure. A preference change to Instant during the save prevents departure; a change during flight ends presentation immediately. Live reduced motion, skip in any phase, context loss, mode/owner changes and restored progress bypass arrival. Returning from a hidden tab finalizes travel without replaying suspended time. Camera manipulation releases following immediately, and ending the flight preserves that released view. Reports include the final following state and interruption reason.

Replay derives the cue's stop identity from the currently displayed journey while its new checkpoint is saving. The prior completed record cannot supply an out-of-range stop. Presentation and expiry do not write checkpoints or alter answers, score, completion lineage or stamps.

## Verification

- Full Vitest suite: 770 tests passed across 114 files. Coverage includes exact 180ms expiry, no cue replay, stale reports/skip/cleanup, command/run/stop scope, reduced motion, owner/mode cleanup, focus once, save order, no arrival checkpoint write and replay while the replacement checkpoint is pending.
- ESLint, Prettier, standalone TypeScript and whitespace checks passed. The production webpack build passed compilation, TypeScript and all 25 pages; offline-worker generation passed separately. The default project build configuration is unchanged.
- All nine Arrival scenarios passed in desktop and mobile Chromium: natural offline completion, released-camera completion, repeated keyboard skip in each of three flight phases, and hidden-tab/context/Instant/reduced-motion interruptions. Browser evidence records one cue with the next task already present, an unchanged revealed prefix, and identical checkpoint data before/after presentation. Reload opens the saved question without a cue. Axe found no expedition-workbench violations in the natural-arrival cases.
- Existing route checks passed across runs: first-question secrecy, all seven answered stops and six legs, real context restoration, review/picking, full results and replay, reduced-motion short landscape, unavailable WebGL and all six Wonders flights. Flight resource checks also verify cleanup and scheduler idle after a hidden-tab interruption with released camera.

The real-time offline case retains the four-second flight. Phase-specific tests use Playwright's clock to avoid missing departure/arrival windows under software WebGL. Cue-row captures hold the clock and animation at its midpoint for inspection; production has no added waiting period. Full-workspace captures use normal resumed rendering.

Evidence: [desktop report and unchanged checkpoint](desktop-evidence.json), [mobile report and unchanged checkpoint](mobile-evidence.json). These are local headless measurements, not physical-device performance results.

Screenshots: [desktop confirmation row](desktop-confirmation.png), [mobile confirmation row](mobile-confirmation.png), [desktop next question](desktop-question.png), [mobile next question](mobile-question.png), [released camera view](desktop-released-view.png).

## Review and next step

Independent review, physical-phone performance, real Safari and manual assistive-technology validation remain pending. Mobile browser captures use emulation. The next concept is [Geography layers](../../.ulpi/design/globe-concepts/05-geography-layers.md). Keep stacked PR bases while predecessor PRs remain unmerged.

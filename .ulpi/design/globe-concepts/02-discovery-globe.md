# 2. A growing discovery globe

Status: implemented and locally validated; independent review pending. See [implementation notes](../../../docs/discovery-globe/IMPLEMENTATION.md).

Bind to [DESIGN.md](../DESIGN.md) and all [shared rules](README.md). Depends on concept 1.

> Every screen must read as the same product if placed side by side.

Design read: a calm collection of places already learned, visible directly in the atlas. Nocturne's orbital locator links a spatial model to a ruled text inventory.

## Flow and data

Explore → expand “Discoveries” → select an earned place in list or on globe → read its explanation/location/source and related stamp status. “View passport” opens existing passport access for the current owner, with return focus. Selection may focus the globe but never requires WebGL. One primary detail action: View passport; list selection is an ordinary button, not a menu. Empty: “Complete a Wonders stop to reveal a place here.” with “Open expeditions”.

Derive unlocks from committed, validated Wonders progress for the current owner and exact compatible content version. A valid earned Wonders stamp preserves all seven unlocks during replay; otherwise use validated committed attempts. Do not trust summary counts alone when checkpoint hydration fails. Do not create a parallel progress database or award new stamps. Invalid, incompatible and unavailable data produces an honest unavailable/partial status, not guessed discoveries. Existing older stamp lineage must not infer unknown new-version locations; engineer must map only validated matching catalog records.

Refresh retains committed discoveries. Failed save does not promote transient feedback to durable discovery. Subscribe to existing `globeplay:expedition-saved` and relevant owner/session changes; reload on a fresh Explore visit. Clear previous-owner results immediately before a new async request, guard stale results, keep device/account records isolated. Copy: “Saved on this device” where status is needed. No implicit sync/adoption.

## Components and scene

`DiscoveryPanel` in Explore's existing dock: compact heading/count, ruled list of unlocked place names, then selected detail. Props: validated discoveries, selected ID, loading/error, onSelect/onRetry/onPassport. Labels include place and country/shared landscape, not only icons. Detail uses existing catalog explanation/source links and `PassportStamp` where earned; otherwise “Complete the expedition to earn its stamp.” Do not depict partial completion as an earned stamp.

`DiscoverySceneCommand` reuses concept 1 models. Selection comes from engine hit-test ID and has a list-button equivalent. Pick only visible front-side models, with coarse-pointer hit tolerance; empty hits preserve ordinary country selection. Selected locator and text status indicate selection without color alone. No model hit-testing when discoveries are hidden or an assessment is active.

Only Explore shows the persistent collection. Quiz and active expeditions suppress it entirely so prior unlocks cannot answer new/replayed questions. Expedition run landmarks remain owned by its own post-answer command. Reconcile one final visibility set behind the engine boundary instead of competing direct mutation.

## States and accessibility

Loading retains panel structure with “Loading discoveries”; failure has Retry and keeps search usable. Missing model still has list/details. Offline is fully usable after bundled data is available. Close detail restores focused list trigger; switching mode closes the view. Context recovery reconstructs models from current owner only. No loading animation besides existing indicator.

List wraps/scrolls at narrow widths; detail uses normal flow rather than an extra overlay. Keyboard Tab/Enter selects, explicit Back/close restores focus. Polite selection announcement contains place name once; canvas is not required to earn or inspect progress. Camera focus is cancelable and instantaneous with reduced motion.

## Acceptance and handoff

- Partial committed run shows exactly its attempted places; completed stamp preserves seven through replay.
- Failed saves, invalid checkpoints, incompatible content and missing storage do not fabricate unlocks.
- Owner change, stale async response, sign out, refresh and mode switch preserve boundaries and remove hidden hit targets.
- Clicking visible model and keyboard list selection open equivalent facts/stamp state; no quiz/replay spoilers.
- Verify empty/loading/error/partial, no-WebGL, keyboard focus return and renderer disposal. Run shared checks.

Preflight: inherited 29/32; added no tokens, top-level navigation or card families. Revision: stamp presentation distinguishes partial discoveries from full earned completion. Target `nextjs-senior-engineer`; implement exactly this spec using existing Radix/shadcn and engine ownership.

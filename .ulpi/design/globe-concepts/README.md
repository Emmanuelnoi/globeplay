# Globe concepts: sequential implementation handoff

Bind every concept to [DESIGN.md](../DESIGN.md), the locked Nocturne Orbital Console. Register: product. Design system: existing Radix primitives and shadcn/ui structure. Direction: technical. Design read: an instrument-precise night atlas accumulates meaningful evidence of exploration.

> Every screen must read as the same product if placed side by side.

Reference provenance: parent task supplies an already-inspected Fenn video, https://x.com/nal_uh/status/2108255987253891214, described as a stylized globe over Apple Maps with raised terrain, landmarks, trees, clouds, auroras and aircraft trails. This design pass uses that supplied observation, not an independent video inspection. Take miniature spatial landmarks, continuity of travel and legible depth. Reject pink clouds, ambient auroras and wholesale imitation. Synthesize with GlobePlay's existing blue orbital locator, question-first teaching, persistent Three.js engine and bounded learning dock.

## Delivery order

### Resume point — 2026-10-23

- Baseline Wonders work is merged in [PR #30](https://github.com/Emmanuelnoi/globeplay/pull/30).
- Concept 1, Landmark reveals, is merged in [PR #31](https://github.com/Emmanuelnoi/globeplay/pull/31), with passing CI. Evidence lives in [the implementation notes](../../../docs/landmark-reveals/IMPLEMENTATION.md).
- Concept 2, Discovery globe, is implemented and locally validated in [draft PR #32](https://github.com/Emmanuelnoi/globeplay/pull/32) on `feat/discovery-globe`. See [its implementation handoff](../../../docs/discovery-globe/IMPLEMENTATION.md). Independent review and physical-phone validation remain pending.
- Concept 3, Route trails, is implemented in [draft PR #33](https://github.com/Emmanuelnoi/globeplay/pull/33) on `feat/expedition-route-trails`, stacked on `feat/discovery-globe` while #32 remains open. See [its implementation handoff](../../../docs/route-trails/IMPLEMENTATION.md). Independent review and physical-phone validation remain pending.
- Concept 4, Arrival moment, is implemented in [draft PR #34](https://github.com/Emmanuelnoi/globeplay/pull/34) on `feat/expedition-arrival-moment`, stacked on `feat/expedition-route-trails` while #33 remains open. See [its implementation handoff](../../../docs/arrival-moment/IMPLEMENTATION.md). Independent review and physical-phone validation remain pending.
- Concept 5, Geography layers, is implemented and ready for independent review in [PR #35](https://github.com/Emmanuelnoi/globeplay/pull/35) on `feat/geography-layers`, stacked on `feat/expedition-arrival-moment` while #34 remains open. Quality and all three browser CI shards passed after the browser-failure fixes and an infrastructure-only rerun. See [its implementation handoff](../../../docs/geography-layers/IMPLEMENTATION.md), including WebKit coverage and remaining manual validation limits.
- Concept 6, Build your journey, is implemented and locally validated in [draft PR #36](https://github.com/Emmanuelnoi/globeplay/pull/36) on `feat/build-your-journey`, stacked on `feat/geography-layers` while #35 remains open. See [its implementation handoff](../../../docs/build-your-journey/IMPLEMENTATION.md). The isolated feature passed 812 unit/component tests, the production build, a 32-case Chromium regression batch and all 24 custom-journey browser scenarios across Chromium/WebKit runs. Remote CI could not start because the GitHub Actions budget blocks further use; restore the budget and rerun checks. Independent approval and manual device/assistive-technology validation remain pending. Concurrent compact-workbench and security edits are excluded from this feature.
- Concept 7, Environmental detail, is implemented and locally validated in [draft PR #37](https://github.com/Emmanuelnoi/globeplay/pull/37) on `feat/environmental-detail`, stacked on `feat/build-your-journey` while #36 remains open. See [its implementation handoff](../../../docs/environmental-detail/IMPLEMENTATION.md) for tier budgets, lifecycle, visual evidence and validation: 829 unit/component tests, 27 applicable Chromium/WebKit scenery scenarios, a final 22-case shared Chromium regression batch and the production build passed. Remote CI could not start because the GitHub Actions budget blocks further use; restore the budget and rerun checks. Independent approval and manual device/assistive-technology validation remain pending.
- All seven concepts now have implementations. The next step is independent review of the stacked PRs and the remaining manual validation. The user explicitly authorized continuing through Environmental detail while predecessor reviews remain pending; no predecessor PR was merged to proceed.

First commit and PR the existing project baseline. Then implement, independently review/test/build, commit and create one PR for each concept, in this order:

1. [Landmark reveals](01-landmark-reveals.md)
2. [Discovery globe](02-discovery-globe.md)
3. [Route trails](03-route-trails.md)
4. [Arrival moment](04-arrival-moment.md)
5. [Geography layers](05-geography-layers.md)
6. [Build your journey](06-build-your-journey.md)
7. [Environmental detail](07-environmental-detail.md)

Use sequential branches/stacked PR bases where earlier PRs remain unmerged. A later concept includes its predecessors as dependencies, not duplicate changes in its PR diff. Do not merge PRs merely to proceed. An independent reviewer fixes or sends back material issues before the next concept begins. Report physical-phone validation honestly if unavailable.

## Shared implementation rules

- Preserve score/stamp rules, question secrecy, guest/account ownership and explicit sync consent. Expedition stamps are local to this device for the relevant owner; never label them cloud-synced.
- React emits serializable commands. All Three.js objects, raycasting, disposal and frame scheduling live behind the existing engine boundary. Reuse capability tiers, resource registry, flight lifecycle and single render scheduler.
- Async loads are owner/run scoped; stale completion cannot repopulate the scene after switching owner or mode. Context recovery replays current commands only. All layers dispose cleanly and avoid steady allocation.
- Existing primary navigation stays at four items. New exploration controls use one compact disclosure/section, not new top-level modes. No stacked modal flows or new card grids.
- In all specs: empty/loading/partial/error/success states use existing tokens and plain copy; offline bundled data remains usable; refresh reconstructs durable data; Back/mode changes clear transient scene state without destroying the canvas; session expiry clears owner-specific overlays.
- Keyboard/text alternatives cover all canvas meaning. Existing visible focus, solid contrast pairs (primary/surface 16.64:1, muted/surface 8.53:1), Lucide icons, Manrope/IBM Plex Mono, 6/12px radii and existing motion scale apply. New controls target 44px desktop and 48px touch. Narrow and 200% zoom views scroll inside existing dock bounds, preserve safe areas and short-landscape globe space.
- Reduced motion disables camera tween, particles and ambient motion; instant travel bypasses travel presentation. No decorative layer may reveal an unanswered target or intercept country selection.
- Required feature tests must test behavior, failures and lifecycle rather than duplicate implementation. Review includes useful existing tests, lint/typecheck, full test suite and production build. Browser-check desktop and narrow view, keyboard operation, reduced motion, console errors and single canvas.

## Design preflight

The shared spec gate passes: zero new palette/font/radius systems; zero banned marketing gradients, generic glass grids, nested cards, emoji controls or faux statistics. Views vary by geography workspace, ruled discovery list and journey itinerary rather than equal cards. One primary action per state and four primary navigation items. Every concept defines error/empty/fallback states, keyboard equivalent and motion behavior. Implementation-level contrast and visuals remain verification requirements, not claims that code has passed.

Shared self-critique: distinctiveness 3, hierarchy 4, consistency 4, accessibility 3, state coverage 4, copy 3, restraint 4, motivated motion 4 = 29/32. Revisions made: future route geography is hidden rather than faintly exposing answers; arrival reserves landmark reveal for after submission; climate/time geography explicitly labels simplifications.

## Build handoff

Target agent for each concept: `nextjs-senior-engineer`. Use installed project dependencies and existing Radix/shadcn behavior; no design-system setup is needed. Implement exactly this spec. Theme the design system with our locked tokens; do NOT redesign or re-implement its components. Read relevant installed Next.js guides before code. Independent reviewer validates the acceptance list and reports residual limits before root commits and opens that concept's PR.

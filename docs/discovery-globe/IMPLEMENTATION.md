# Discovery globe — implementation handoff

Updated: 2026-10-21. Branch: `feat/discovery-globe`.

Review: [draft PR #32](https://github.com/Emmanuelnoi/globeplay/pull/32). Independent review is pending.

## Behavior and data authority

Explore includes one Discoveries disclosure in its existing bounded dock. It lists committed Wonders places with their catalog explanation, coordinates and source links. List buttons and front-side globe models open the same details. Closing details returns focus to the list trigger; View passport opens the existing Passport for the current device/account source and returns focus when closed.

The loader hydrates the current owner's exact compatible Wonders checkpoint. Partial runs expose only committed, validated attempts. Matching-version completion lineage and a valid matching stamp preserve all seven places during replay. Stamp summaries and older standalone lineage do not infer new-version unlocks. Missing, incompatible or corrupt storage produces an unavailable/partial message without guessing discoveries. No new database, saved schema or awards were introduced; the existing `completedRunId` is exposed by the progress reader to establish version-specific completion.

The disclosure reloads on each fresh Explore visit/open and existing expedition-save/progress-restore events. Owner changes remove the prior keyed session and its leased command before loading the next owner. Request revisions reject stale responses. Failed saves never promote transient run feedback into this collection.

## Scene and interaction

One engine command reconciles run landmarks and persistent discoveries. Only Explore supplies discovery models; Quiz and expeditions suppress the collection. Closing Discoveries or collapsing the Explore dock removes model hit targets. The engine reuses the existing miniature layer and resource lifecycle. Projected model bounds allow front-side picking with bounded mouse/touch tolerance; drags and empty hits preserve ordinary country interaction. Selection uses the existing locator, a visible Selected label and the workspace's existing polite announcement.

Selection reuses cancelable camera travel and reduced-motion placement. WebGL is optional for all list/details/Passport flows. No new top-level navigation, overlay, font, palette or card family was added.

## Verification

- Full Vitest suite: 754 tests passed across 111 files. Focused Discovery regressions passed again after the touch-focus correction.
- ESLint, Prettier, TypeScript and whitespace checks passed. The final production build passed compilation, TypeScript and all 25 generated pages with `pnpm exec next build --webpack`; offline-worker generation passed separately. The default Turbopack build configuration remains unchanged.
- Mobile Chromium: all three Discovery scenarios passed. Coverage includes an actual committed incorrect answer, refresh, list and model selection, source/stamp details, Passport return focus, Quiz suppression, replay with retained unlocks, reduced-motion short landscape, corrupt storage, retry and unavailable WebGL. Selection announcements and a single canvas passed; axe reported no violations in the Discovery panel.
- The existing six-flight Wonders regression passed in desktop and mobile Chromium after the engine changes.
- Desktop Chromium passed the same three scenarios after the final focus correction. Commands: `pnpm exec playwright test e2e/discovery-globe.spec.ts --project=mobile-chromium` (3 passed, 34.0s), the same command with `--project=chromium` (3 passed, 34.6s), and `e2e/flight-rollout.spec.ts` in the earlier two-project run (2 passed).

Screenshots: [desktop details](desktop-detail.png), [earned collection](earned-discoveries.png), [mobile details](mobile-detail.png), [short landscape](short-landscape.png). Mobile captures use browser emulation.

## Remaining review

Independent review, real-phone performance, real Safari and manual assistive-technology validation remain pending. Local browser emulation is not physical-device evidence. After review, the next concept is [Route trails](../../.ulpi/design/globe-concepts/03-route-trails.md).

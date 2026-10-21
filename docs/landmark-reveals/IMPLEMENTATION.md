# Landmark reveals — implementation handoff

Updated: 2026-10-21. Branch: `feat/wonders-landmark-reveals`.

Review: [draft PR #31](https://github.com/Emmanuelnoi/globeplay/pull/31). Independent review is pending.

## Behavior

Wonders questions reveal a procedural miniature after evaluation, for correct and incorrect answers alike. All seven models accumulate within the current run. Restoring feedback reconstructs the same set without replaying the reveal. Replay, exit, mode changes and identity verification changes clear the scene. A failed checkpoint save retains the evaluated miniature alongside the existing save warning and retry controls.

The Wonders route omits unanswered locators and paths, including in previews. Other expedition packs retain their route behavior. Aircraft may travel to the next stop, but its miniature remains hidden until evaluation. Scores, hints, stamps and checkpoint schemas are unchanged.

React publishes serializable owner/run commands through a leased store; stale session cleanup cannot overwrite a newer scene. The engine owns geometry, materials, placement, disposal and the 180ms reveal through its existing render scheduler. Reduced motion, restoration, hidden tabs and context loss settle models statically. Model construction failure retains a locator; unavailable WebGL retains the feedback text and task controls. Country picking continues to raycast only the Earth mesh.

## Validation

- `pnpm test:run`: 743 tests passed across 109 files.
- `pnpm lint`, `pnpm typecheck`, `pnpm format:check` and `git diff --check` passed.
- Production Webpack compilation, TypeScript, all 25 generated pages and offline-worker generation passed.
- Desktop Chromium: all seven reveals, incorrect-answer reveal, static feedback restore, replay, mode exit, stable canvas, idle rendering, unobstructed country picking and axe checks passed. Short-landscape reduced-motion keyboard continuation and WebGL fallback passed. The existing six-flight regression passed with no future miniature during travel.
- Mobile Chromium passed the same four scenarios. Final browser command: `pnpm exec playwright test e2e/landmark-reveals.spec.ts e2e/flight-rollout.spec.ts --project=chromium --project=mobile-chromium` — 8 passed in 2.6 minutes. Page-error checks and a single persistent canvas passed in both full reveal runs.

Visual evidence: [desktop feedback](desktop-feedback.png), [mobile feedback](mobile-feedback.png), and [short-landscape keyboard continuation](landscape-keyboard-continue.png). Per-stop captures remain in the ignored local `test-results/` folder.

All seven procedural silhouettes were also visually inspected in [an enlarged high/low-detail gallery](model-silhouettes.png). The gallery uses an oblique inspection camera; it does not represent their in-app scale.

The default Turbopack build hit an environment restriction while binding its CSS worker port, including an escalated retry. Verification uses the installed Next.js CLI's supported Webpack alternative: `pnpm exec next build --webpack`, followed by `node scripts/build-service-worker.mjs`. This does not change the project's default build configuration.

## Remaining review

- Independent code review is pending; this is a reviewable first concept, not approval to implement concepts 2–7.
- Physical-phone performance, real Safari, manual assistive-technology checks and hosted release gates remain outstanding. Browser emulation does not replace those checks.
- Miniatures are illustrative and intentionally local in footprint. Existing globe zoom and orbit controls expose their shapes in more detail. No interaction or cross-session discovery persistence is added in this concept.

After review, continue with [Discovery globe](../../.ulpi/design/globe-concepts/02-discovery-globe.md).

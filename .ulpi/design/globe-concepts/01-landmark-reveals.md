# 1. Answered Wonders become miniature landmarks

Status: implemented; independent review and physical-phone validation pending. See [implementation notes](../../../docs/landmark-reveals/IMPLEMENTATION.md). Bind to [DESIGN.md](../DESIGN.md) and [sequence](README.md).

> Every screen must read as the same product if placed side by side.

Design read: a precise night atlas gains physical memories at places the learner has just investigated. Direction: technical, Nocturne Orbital Console. The orbital locator anchors each miniature; no new palette, typography, cards or celebratory particles.

## Flow and visibility contract

Start Wonders → answer current question → evaluation/feedback → show that stop's miniature → Continue → retain answered miniatures for the current run. Correct and incorrect answers both unlock the visual after evaluation; this is learning feedback, not a correctness reward. Scoring, hints, completion and stamp rules remain unchanged.

Derive visibility from validated journey attempts and phase, never from camera destination, country hover, speculative answer selection, or flight progress. In answering phase, only prior attempted stops are visible. In feedback, include the just-answered stop. All seven are visible at results. Replay clears current-run reveal state; persistence across sessions/Explore is concept 2. Restored feedback and attempts reconstruct the same visible set without replaying reveal motion.

No current/future model, locator, label or accessible announcement may reveal an unanswered destination. Existing task wording and intentionally provided clues remain authoritative. Avoid leaking geographic target through scene metadata exposed in controls. Other expedition packs receive no placeholder monument models.

## Models and components

`GlobeLandmarkLayer`, engine-owned, consumes serializable `{id, latitude, longitude, kind}` records plus reduced-motion/capability state. React sends commands; it does not mutate Three objects. Stable source IDs and coordinates come from the Wonders catalog:

| Stop | Distinct procedural silhouette |
|---|---|
| petra | rock slab, recessed doorway and a columned stepped facade |
| taj | central dome over square base with four slender corner towers |
| wall | bending crenellated wall with two raised watchtowers |
| reef | branching coral forms above an irregular low reef bed |
| serengeti | flat grassland base with broad flat-topped acacia silhouette |
| iguazu | curved cliff ledge with several pale vertical waterfall strips |
| machu | stepped terraces, small angular buildings and two mountain forms |

Use pale cool text/surface tones and restrained existing electric-blue locators, not a separate accent per model. Natural/built shapes convey identity; label models as illustrative miniatures, not scale reconstructions. Iguazú retains the catalog's shared Argentina–Brazil wording. No downloaded third-party assets or animation dependencies are needed.

Geometry aligns to the outward surface normal and keeps country boundaries readable. The miniature's footprint must remain local, with far-side occlusion and bounded apparent size. Low tier uses fewer segments/components, retaining recognizable silhouettes. Share materials/geometries where useful; dispose owned resources exactly once on replacement, teardown and context recovery. Do not allocate per frame. Cap visible Wonders miniatures at seven.

`LandmarkFeedback` is one short line in existing feedback, for example “Petra revealed on the globe.” An accessible text alternative names the landmark and location already disclosed by feedback. It does not add a second primary action. The existing Continue action and feedback-heading focus remain primary. Canvas models are presentational in this concept; discovery selection belongs to concept 2.

## States, motion and layout

First reveal uses the locked one-shot 180ms opacity/scale feedback, without bounce or camera takeover. Reduced motion and resumed state are instantaneous. Loading/recovering globe retains textual feedback; unavailable WebGL permits completing every task. A model failure falls back to a static locator and text, never blocking Continue. Save failure retains the current-run visual but must not claim it is saved; existing retry/recovery controls remain.

Exit, mode switch and pack change clear active-run scene commands; stale effect cleanup must not overwrite a newer run. Owner change clears commands before any asynchronous reload. Hidden-tab rendering pauses; a reveal completes statically on return rather than replaying a backlog. Repeated command delivery is idempotent.

Desktop and touch use existing bounded dock, scroll and safe-area behavior. No new overlay consumes globe height. Text uses the existing 14/21 body role (15px narrow), Manrope and existing muted/primary contrast pairs. Screen-reader announcement occurs once with feedback; do not create competing live regions. All continuing actions remain keyboard accessible, 44px desktop/48px touch.

## Acceptance and verification

- Test all seven model kinds and valid finite placement; assert disposal and idempotent replacement.
- Test no models on first question, exactly one after first correct or incorrect evaluation, accumulated models after later answers, all seven at results, and no upcoming models during flight.
- Test restored feedback, replay, owner/mode change, content mismatch, save failure and WebGL fallback.
- Verify reduced motion has no reveal tween and active rendering stops after the one-shot reveal.
- Browser-check desktop, narrow portrait and short landscape: actual miniatures visible after feedback, silhouettes distinct, no country-picking obstruction, one persistent canvas and no console errors.
- Run existing relevant expedition/globe tests, required lint/typecheck/full tests and production build before PR.

## Preflight and handoff

Spec gate: zero added fonts, palette families, radii, banned gradients, nested cards, emoji controls or looping effects. Existing AA contrast ratios apply (primary/surface 16.64:1, muted/surface 8.53:1); existing visible focus ring retained. One primary action, seven illustrative models maximum, no extra navigation. Visual implementation verification remains the engineer/reviewer's responsibility.

Scores: distinctiveness 3, hierarchy 4, consistency 4, accessibility 3, states 4, copy 3, restraint 4, motion 4. Total 29/32. Revision: restricted models to answered stops and preserved static restoration to prevent clues and duplicate celebrations.

Target: `nextjs-senior-engineer`. Use existing Radix primitives/shadcn structure and GlobeEngine command boundary. Implement exactly this spec. Theme the design system with our locked tokens; do NOT redesign or re-implement its components. Read the installed Next.js guides before writing code.

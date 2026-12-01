# 4. A brief arrival moment

Bind to [DESIGN.md](../DESIGN.md) and [shared rules](README.md). Depends on the existing flight lifecycle and concepts 1–3.

Implementation: [draft PR #34](https://github.com/Emmanuelnoi/globeplay/pull/34) on `feat/expedition-arrival-moment`, stacked on `feat/expedition-route-trails`. See [the implementation and validation handoff](../../../docs/arrival-moment/IMPLEMENTATION.md). Independent review and physical-phone validation remain pending.

> Every screen must read as the same product if placed side by side.

Design read: travel resolves clearly into the next learning task, with a quiet arrival cue rather than an additional cinematic scene.

## Spoiler-safe sequence

Existing saved-next-stop transition → existing four-second flight → brief arrival cue → next question. Use the final arriving phase and a single locked 180ms text/locator confirmation; do not add seconds of compulsory waiting. “Ready for the next stop” is the safe default before an unanswered question. The landmark itself is revealed only after answering, by concept 1. On reviewed/already answered locations a revealed landmark may remain visible. Never resolve the camera onto a hidden answer solely for the arrival flourish; retain existing permitted flight framing and question-first behavior.

Instant travel and reduced motion bypass the arrival animation and enter the question immediately. “Skip travel” skips the entire travel/arrival presentation, not just one stage. Any additional cue exposes “Continue”/“Skip arrival” only if it actually blocks; preferred implementation does not block. Do not change save order: the next checkpoint is committed before travel, and a presentation failure cannot duplicate/lose an answer.

## Components and lifecycle

Extend existing `ExpeditionFlight` presentation and flight end report rather than create a second flight store. A single command/run/stop identity owns the transition. Late events from previous flights are ignored. Natural completion can show the brief cue once; skip, interruption, mode exit, owner change, context loss and restored checkpoints bypass it. Camera direct manipulation releases following immediately and does not snap back for arrival. If retaining a cue in feedback, use the existing single 180ms confirmation token.

Text remains in the existing flight/dock status row. No modal, toast or extra fixed overlay. Focus moves from Skip travel to the next task heading once presentation ends; no temporary focus jump to a cue that immediately disappears. Screen reader announces the next stop ordinal/task once, not a stream of “arriving” messages or undisclosed country names.

## States and edge cases

No active flight: no cue. Loading/failed/context-lost globe: task opens without cue. Refresh/resume: open persisted question directly. Hidden tab: finalize presentation safely on return with no replay backlog. Double skip/natural-end race is idempotent. Changing travel preference to Instant while flying finishes the presentation and exposes the saved task once. Disposed timers/listeners cannot mutate a later run.

Existing dock bounds/safe areas, touch target scale and contrast apply. Narrow flight titles continue using safe authored labels; do not introduce truncation of primary actions. No network/assets needed; offline identical.

## Acceptance and handoff

- Natural completion produces one short cue and one next task; skip at departure/cruise/arrival produces one next task.
- Instant/reduced motion and restored checkpoints produce no arrival wait/tween.
- Test stale callbacks, repeated skip, owner/mode switch, visibility suspension, context loss, interrupted camera and mid-flight preference change.
- Assert no unanswered model/location added, no duplicate checkpoint/score/stamp, focus ends on task and no focus trap.
- Browser-check actual transition and reduced motion, then run shared verification/build.

Preflight: inherited 29/32. Revision: arrival reveals the task state, while landmark reveal remains after evaluation to preserve the learning contract. Target `nextjs-senior-engineer`; implement exactly with existing Radix/shadcn and flight engine lifecycle.

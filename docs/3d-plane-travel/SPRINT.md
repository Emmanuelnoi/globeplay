# Pilot sprint

Objective: implement one long journey and gather evidence before expansion.

1. [x] Inspect existing engine, route bridge, journey and progress safeguards.
2. [x] Select longest packaged Wonders leg and record scope/design contract.
3. [x] Implement bounded flight geometry, orientation, trail and clock.
4. [x] Coordinate save-first presentation, camera, skip and fallback behavior.
5. [x] Add local diagnostic report and reproducible comparison procedure.
6. [x] Verify math, state races, resource disposal and save failure with tests.
7. [x] Verify browser travel, reload, skip, fallback and desktop/mobile layout.
8. [x] Record validation and limitations in EVALUATION.md.
9. [ ] Human evaluation on physical devices; decision to retain/change/remove.

Acceptance: only reef → serengeti flies; four visible seconds; stable existing
canvas; no score/answer/stamp mutation from skip; save failure does not depart;
reload resumes destination; zero retained flight resources after completion;
reduced-motion/non-WebGL learning works; hidden tab does not consume flight
clock; drag does not cancel plane; display updates bounded to 4 Hz plus terminal
callbacks; pilot can be compared with the existing instant transition.

Expansion requires human sign-off based on experience and physical-device
measurements. Automated correctness and headless timing are supporting evidence.

## Follow-up sprint

- [x] Shorten the single pilot to four seconds.
- [x] Exclude travel from active learning time, with a regression test.
- [x] Reveal expedition facts after answering; preserve reasoning inputs and hints.
- [x] Move expedition references from preview, runner and results into About.
- [x] Move mobile About out of the dock and improve interaction feedback.
- [x] Verify all unit tests (728), lint, and production build.
- [x] Complete final desktop/mobile layout, sources, accessibility and flight checks.
- [x] Save final screenshots and diagnostic limitations in the follow-up results.
- [ ] Complete physical-device timing and learner evaluation before expansion.

See [follow-up notes](FOLLOW-UP.md) for behavior and comparison limits.

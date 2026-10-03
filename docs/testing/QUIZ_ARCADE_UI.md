# Sprint 5 / Phase 2 — Playable Quiz Arcade

- Lazy-loaded bottom dock: four formats, three difficulties, counts 5/10/15/20.
  Explicit selection/confirmation and manual feedback/Next. Native radio controls
  support keyboard answers; Find Country has a search alternative without WebGL.
- One scoped timer/visibility listener. Hide, collapse or change modes pauses;
  return requires Resume. Globe picks only select quiz candidates and do not alter
  Explore selections/discovery writes; mode switches never recreate the engine.
- Flags use packaged SVG URLs, precached in the anonymous core manifest. Their alt
  text does not expose the answer. The dock is bounded and internally scrollable
  on mobile/short landscape, preserving the globe field.
- Phase 3 adds durable journals, results/review, statistics and missed-only practice;
  see `QUIZ_REVIEW_RECOVERY.md`. Leave protection now follows pending/failed writes,
  while worker updates remain gated until an active quiz finishes or stops.

Checks: full unit suite, lint/types/build; `e2e/quiz-arcade.spec.ts` covers four-mode
completion, accessibility/keyboard, pause, deadline/stop, picking and offline flags.

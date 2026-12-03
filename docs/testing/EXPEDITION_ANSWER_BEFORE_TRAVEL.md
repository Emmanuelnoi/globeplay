# Answer before expedition travel

Implemented locally 2026-10-27 at the user's request. Aircraft direction and the
destination continent must not give away an unanswered stop.

## Sequence

1. Show the current question without flying toward its location or publishing
   that unanswered location to the route/landmark scene.
2. Confirm and save the answer. A failed save retains the attempt and travel
   intent for explicit retry; it never starts the flight or reveals geography.
3. After the answer checkpoint commits, eligible Wonders legs fly from the
   previous revealed stop to the **just-answered** stop. This applies to wrong
   answers too. The first stop has no prior flight origin and is revealed after
   its answer saves.
4. Show saved feedback after arrival/skip. Continue opens the next question
   without travel or a button naming its destination. The final answered stop
   gets its flight/reveal before See results completes the expedition.

Instant travel, reduced motion, hidden-tab departure suppression, unavailable
WebGL and context recovery retain their existing safe alternatives. Refresh
during travel opens the saved feedback without replaying the aircraft or asking
the same question again. Arrival is presentation only and does not save twice.

Scene publication now uses the committed answer prefix; pending new/replayed
questions can clear prior geography immediately. A flight-tagged scene suppresses
route-camera focus so revealing the authorized endpoint does not snap the camera
there before the plane departs. Following/released camera behavior stays with the
flight controller. Travel time remains excluded from active learning time.

No question text, content/scoring version, editorial digest, database schema or
saved answer was changed. Earlier records in answering phase resume their
unanswered question; feedback records resume feedback. Existing flight rollout
documents describe historical behavior; this sequence supersedes them.

## Verification

- Focused unit/component suite: **107 tests across 20 files passed**, covering
  save-before-departure, no pre-answer geography, retries/conflicts, wrong answers,
  travel timing, instant travel, route camera ownership and flight cleanup.
- Production build, TypeScript, lint, formatting and `git diff --check` passed.
  Build ID: `zvvvQJnL-vB7enNHYPZYy`.
- Six focused Chromium browser checks passed: natural arrival while offline,
  skip/reload of saved feedback, reload during flight, unavailable WebGL, context
  loss and the persisted travel preference.
- Browser validation remains partial. The initial seven-stop check reached
  Great Wall feedback before its skip action raced natural arrival; the test now
  waits for natural arrival on every leg. A separate camera check hit globe
  startup timeout. The cross-browser rerun stalled in the headless renderer and
  was stopped; an isolated Chromium rerun then remained in globe loading before
  any answer. The complete seven-stop/mobile/WebKit acceptance run is therefore
  **not recorded as passed**.

The updated browser specifications cover all six post-answer legs (including the
final destination), focus, skip, natural arrival, reload, reduced/instant travel
and preserving one globe canvas.

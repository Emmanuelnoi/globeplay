# Pilot follow-up and expedition interaction

## Scope

Keep the Great Barrier Reef → Serengeti pilot as the only animated leg. Shorten
it from six to four visible seconds. This reduces waiting; it does not establish
better frame pacing. Existing six-second reports under `results/` are historical,
not measurements of this revision.

## Implemented changes

- Exclude the flight presentation from persisted active learning time. Restart
  the learning clock after arrival, skip, or fallback. Existing saved times are
  preserved; older runs may include presentation time.
- Clear leftover drag momentum before settling the arrival camera so the shorter
  flight returns to idle without drifting from the destination.
- Keep the estimate and its caveat compact. Place mobile About in the bottom
  navigation instead of floating over dock content.
- World Expeditions now presents a challenge before the explanatory story.
  Answer-bearing stop titles, location labels, route prose and stories appear
  with feedback. Unanswered stop names are also withheld from screen readers.
  Comparisons retain their measurement tables; clock questions retain supplied
  offsets. Hints remain optional and retain their displayed points cost.
- Compact the runner header and place the question first on mobile. Avoid
  repeating the same prompt above answer controls; retain radio-group legends
  for assistive technology and any distinct task instructions.
- Identify Iguazú in its question so it stands alone. Replace two capital hints
  that previously referred to a now-hidden heading with usable first-letter clues.
- Sources for all five packs move to About → Sources, grouped by expedition.
  Preview, runner and result review no longer contain source lists. About loads
  the source component only when requested, with isolated failures and retry.
- Buttons, icon controls, answer choices and reference links have visible hover,
  keyboard-focus and pressed feedback. Answer controls disable while saving.

## Learning intent and limits

This is guided exploration: attempt → optional hint → confirm → explanation →
continue. Wrong answers still reveal the story and allow progress. The route
preview and globe provide geographic context; this is not a closed-book exam.
Scoring rules, answer IDs, checkpoint contracts and saved stamps are unchanged.
Old and new scores should not be used to measure the benefit of this UI change:
older runs showed the story before answering. No competitive claims are made.

## Remaining evaluation

Use the existing `travel=instant` baseline on the same physical device. Compare
five completed flights and five instant journeys; record device, rendering tier,
frame intervals, responsiveness, skip behavior and comfort. Compare three- and
four-second variants only if learners still describe the pause as too long.
Have 5–8 learners try the flow in counterbalanced order, then ask them to locate
or describe the route without looking at the facts. Record comprehension,
enjoyment, discomfort, and whether they skip. Do not expand to every wonder
until those observations support it. These human/device measurements cannot be
substituted by headless browser results.

## Validation completed — 2026-10-13

- Fresh production build passed compilation, TypeScript, static generation and
  offline-worker generation (`D6ugcB5QIRzw_OFS9Yeq3`).
- The previous full suite passed 728 tests. The final shared task-control cleanup
  passed 23 focused expedition and daily tests. Changed code passed ESLint,
  Prettier and whitespace checks.
- All five expeditions completed in the earlier desktop/mobile browser run;
  the saved run report confirms it passed.
- Final desktop and mobile checks passed for question-before-facts, a single
  visible prompt, an immediately visible country input, hover feedback, source
  access, About placement and axe accessibility checks on the source dialog.
- The four-second flight passed on both screen sizes: pause/resume, camera
  release, arrival focus, stable canvas, resource disposal and return to idle.
- Visual review completed; screenshots and uncontrolled flight diagnostics are
  preserved in [follow-up results](results/follow-up/README.md).

Automated implementation validation is complete. Headless frame pacing remains
poor and is not evidence of an experience improvement. Physical-device timing
and learner evaluation are still required before expanding the pilot.

# Expedition question quality and usability

Implemented: 2026-10-13. Scope: the five bundled expeditions, content version 2.
The one-leg flight pilot remains unchanged; expanding flights is not the next priority.

## Learning flow

The learner sees a question, chooses an answer, then receives an explanation
and the stop story. Facts that answer the question remain hidden until submission.
The globe is an available learning aid, not a closed-book assessment. Completed
stops can also be reviewed. Sources remain in About → Sources.

This pass addresses ambiguous context, implausible wrong choices, and hints that
give away the answer. Authored choices previously always put the correct option
first; their source order now varies. The interface already ranks options using
a deterministic hash of the prompt and option ID, so source order was not itself
a visible giveaway. That existing stable display ordering is retained; options
do not reshuffle when the learner interacts with a question.

## Content review

| Expedition | Learning goal | Revision |
| --- | --- | --- |
| Wonders of the World | Connect landmarks with geography and purpose | Nearby countries replace unrelated distractors; Iguazú pairs use plausible South American neighbors; Taj Mahal choices compare monument purposes. |
| Capital Relay | Retrieve capital–country pairs and route order | Remove first-letter hints; distinguish Tokyo from the former imperial capital; explicitly name the Canberra arrival so the last ordering question is self-contained. |
| Border Quest | Distinguish direct neighbors and enclaves | Locate Switzerland using intersecting border clues; distinguish nearby countries from countries that actually touch; infer the surrounding country when leaving San Marino. |
| Climate Lines | Apply latitude, water balance, temperature and elevation rules | Replace country-name repetition and unsupported recall with supplied data and rules. Rainfall and temperature examples are explicitly hypothetical, not national climate measurements. |
| Time-Zone Chase | Calculate with supplied fixed offsets | Remove direction and numerical giveaways in the offset comparison; use longitude-based solar time as a plausible misconception in the civil-time question. |

Authoring rules for subsequent revisions:

- Supply every rule or measurement required for a reasoning task. Recall tasks
  should clearly identify the place or concept being recalled.
- Wrong options should represent a nearby alternative or a recognizable error.
- Hints should suggest an approach or narrow the search, rather than repeat the
  answer. A hint must still help after distractors change.
- Explain why the answer works. Separate supplied exercise data from claims
  about an entire country or live conditions.
- Vary correct-option positions. Keep order controls explicit about direction.
- Do not hide context that the learner needs along with the answer-bearing facts.

## Usability changes

- Focus moves to the actual question, or to the feedback result after submission.
- The scrolling dock resets when the phase or stop changes.
- Mobile feedback and its continue action precede the longer stop story.
- Country search uses the available width; hint and confirm actions share a row
  where space permits.
- Ordering tasks explain the up/down controls and show numbered positions.
- Revealed hints are announced as status text.
- Empty submissions are ignored; globe selections cannot change an answer while
  a checkpoint is saving.

## Saved progress

All five catalog descriptors and packs now use content version 2. Schema version
and scoring version remain 1 (100 points per correct answer, 20 per hint).
Existing version-1 records are preserved, but unfinished version-1 journeys cannot
resume against revised questions. The existing “Restart updated version” flow
starts a compatible run. Previously earned stamps and historical records remain;
old answers are not regraded against new options. Existing best-score retention
is unchanged, so historical bests are not evidence that the two content versions
have equal difficulty.

## Fact checks for revised material

Rechecked on 2026-10-13 against the following primary sources. Existing source
access dates in packs retain the original bibliography dates; this list records
the narrower revision check rather than claiming every source was revisited.

- [NOAA climate zones](https://www.noaa.gov/jetstream/global/climate-zones): water balance, polar threshold, elevation.
- [NOAA coordinates](https://oceanservice.noaa.gov/facts/longitude.html): equator and latitude reference.
- [Swiss FDFA geography](https://www.aboutswitzerland.eda.admin.ch/en/geography): direct neighbors.
- [Austrian foreign ministry geography](https://www.bmeia.gv.at/oev-wien/about-austria/geography): direct neighbors.
- [San Marino authority](https://www.caa-mna.sm/about-san-marino): Mount Titano and surrounding Italy.
- [UNESCO Iguazú](https://whc.unesco.org/en/list/303/): border landscape.
- [Tokyo Metropolitan Government](https://www.english.metro.tokyo.lg.jp/w/000-101-007591): former imperial seat and Edo/Tokyo transition.

## Evaluation before further expansion

This is an editorial and interaction improvement, not measured evidence of
better learning. Run short observed sessions with 5–8 learners, including phone
and keyboard users. Ask them to think aloud on one recall question, one rule-based
question, one border inference and one ordering task.

Record first-attempt accuracy, hints used, requests for clarification, accidental
submissions, scrolling to find controls, and whether learners can explain their
answer after feedback. Ask a related transfer question later in the session to
distinguish understanding from remembering an option position.

Prioritize another question revision if two or more participants misunderstand
the same wording or cannot explain the rule despite answering correctly. Address
any blocked interaction before adding content. Use these sessions to choose the
next content changes; do not infer learning value from completion rate alone.

## Validation

- 79 focused tests passed across expedition content, journey logic, persistence,
  UI, shared daily controls and the flight layer. New regressions exercise empty
  and busy submissions, ignored globe input during saving, and focus/scroll
  transitions between questions and feedback.
- All five version-2 packs pass `pnpm expeditions:validate --catalog --release`.
- `pnpm lint` and the production build pass, including TypeScript checking.
  Build: `a1ZRwDJPPGyy_gZf7bDiK`.
- Browser checks use the production build on desktop and mobile Chromium. The
  first run crossed a roughly 16-hour machine suspension; three loading/reload
  checks failed. All three passed on a fresh rerun on 2026-10-14 without code
  changes. Across the initial run and rerun, all eight scenarios pass: complete
  journeys through all five packs, keyboard/non-WebGL access, offline resume,
  and question/feedback/source layout on both viewport sizes. The complete
  journey checks also cover the existing flight leg and accessibility scans.
- Mobile feedback was visually inspected: the result appears above the stop
  story and the bottom navigation remains outside the scrolling dock.

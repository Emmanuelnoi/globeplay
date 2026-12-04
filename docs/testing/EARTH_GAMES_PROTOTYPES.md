# Earth games prototypes

Local implementation of the [replacement draft](../planning/EXPEDITIONS_REPLACEMENT_DRAFT.md).
Design: [earth games handoff](../../.ulpi/design/earth-games.md).
Human comparison: [facilitator worksheet](../learner-sessions/EARTH_GAMES.md).

## Entry and scope

Open World Expeditions and use “Try the new games”, or open
`/?mode=expeditions&game=mystery` and `/?mode=expeditions&game=borders`.
The two prototypes use the existing persistent globe and searchable country
selection. Existing expeditions and Daily links remain available.

Find Me on Earth includes five progressively clued mysteries, answer lock,
immediate geographical feedback, source links, results and an unscored revisit
for mistakes. Border Dash includes three curated puzzles, valid border moves,
undo/restart, optional neighbour hints and shortest-route comparison. These are
untimed practice games; no ranked submissions or mastery claims are made.

Session records are versioned separately and keyed to the current device/account
owner on this browser. They do not sync or participate in the established
learning-history backup. Save errors retain the current move in memory and offer
retry or explicit discard/reload. Invalid or future-format records require an
explicit replacement action. Browser storage is a convenience for these prototypes,
not a replacement for the production progress repository or cross-tab transactions.

## Content review record

Content version `earth-games-v1`. Source retrieval/check: 2026-10-27. Original
clues and explanations authored for the prototype. Independent human editorial
review remains pending. No current population, border lengths or government
statistics from older sources are used.

| Round | Objective | Supporting evidence |
| --- | --- | --- |
| Kenya | Combine equator and coast | [Kenya embassy location](https://www.kenyarep-jp.com/en/kenya/basic/), [Nairobi profile](https://kids.nationalgeographic.com/geography/countries/article/kenya) |
| Japan | Understand an archipelago | [Island chain, yen and Tokyo](https://kids.nationalgeographic.com/geography/countries/article/japan) |
| Brazil | Combine river and language | [Amazon, Portuguese and Brasília](https://kids.nationalgeographic.com/geography/countries/article/brazil) |
| Egypt | Connect river, landmark and city | [Nile, Giza and Cairo](https://kids.nationalgeographic.com/geography/countries/article/egypt) |
| Australia | Use hemisphere and oceans | [Tourism Australia location](https://www.australia.com/en/facts-and-planning/about-australia/key-facts-about-australia.html), [reef and Canberra](https://kids.nationalgeographic.com/geography/countries/article/australia) |

Border edges were checked against the [historical CIA land-boundary listing
mirrored by MIT](https://start.csail.mit.edu/mirror/cia.gov/library/publications/the-world-factbook/fields/2096.html).
The board contains Portugal, Spain, mainland France, Germany, Switzerland,
Austria and Italy, with all shared land borders between those seven nodes.
Omitted neighbours are outside the puzzle, not assertions that those borders
do not exist. Straight globe lines join representative country positions, not
physical crossing points. Repeated countries are disallowed; Undo retraces moves.

## Verification and release boundaries

Verification on 2026-10-27/28:

- Focused game/component/navigation and existing expedition-workbench run:
  29 tests passed. After the renderer boundary fix, the affected game/component/
  navigation/route-layer run passed 24 tests across four files.
- Production build and TypeScript passed. Final build:
  `uqDY__twtESdbPqbf3FFR` (348 precached build files, four map assets).
- Full lint passed, with affected-file lint repeated after refinements.
  Changed-code formatting and `git diff --check` passed.
- Eight browser checks passed across desktop and mobile Chromium on build
  `1bUYMno6PjQNEpTb_H3lF`: complete five-round mystery and revisit, all three
  border puzzles, invalid moves/undo, refresh, WebGL fallback, persistent canvas,
  and no pre-answer target markers. The final change places reveal explanations
  before the repeated clues; its focused visual rerun is recorded below.
- Explanation-first scene/reveal checks passed on both desktop and mobile Chromium
  (two tests). Inspected the [mobile reveal](../earth-games/mobile-reveal.png);
  retained the [desktop border route](../earth-games/desktop-border-route.png).
- Final-build scene and complete border-puzzle rerun: four checks passed across
  desktop and mobile Chromium. The retained border screenshot reflects this build.

Browser testing found and fixed a shared renderer assumption that every scene
must represent at least three places. Rendering now accepts one- and two-place
scenes while retaining bounds and coordinate/endpoint validation. Component tests
now validate the actual renderer command contract. Visual inspection also led to
a shorter mobile Back label, scroll-to-top on feedback, explanation-first
reveals with expandable clues, and border progress ahead of optional rules.

Physical-device, manual screen-reader, warm-offline and independent human content
review remain release checks. Automated mobile emulation is not a physical-phone
result. No player comparison or educational-effectiveness claim is recorded.

These prototypes implement the engineering portion of draft batches 1–3 and
prepare the batch 4 worksheet. Player sessions, a winning-game decision, main
navigation replacement, expanded reviewed content, production learning-history
integration and deployment are not completed by this prototype build.

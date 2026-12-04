# Resume here: World Expeditions replacement

Saved 2026-11-01 at the user's request to stop here and resume later. Resumed with a local playtest build on 2026-12-02.

## Local playtest

Open [Disaster Response](http://localhost:3000/?mode=expeditions&game=disaster) in the local dev server, or choose **Journeys → World Missions → Try Disaster Response**. The prototype has one fictional region, five dispatch turns, a forecast and three communities to supply. The mission uses a schematic map inside the existing globe workspace. Progress stays with the current owner in this browser.

The [mission design](../../.ulpi/design/world-missions.md) records the route rules and acceptance criteria. The next product decision comes from playing this scenario and judging whether the route and weather tradeoffs feel distinct from Quiz Arcade. Keep the playtest changes local for review.

The local build, lint and 25 focused tests passed. Browser checks covered a winning run, time expiry, saved progress after reload, replay and the existing Daily link. The phone layouts were checked in Chromium and WebKit emulation, with a separate 320px keyboard check.

## Latest feedback and direction

The user says World Expeditions is not fun and repeats the country-finding and
capital-matching questions already in Quiz Arcade. The two replacement prototypes
did not sufficiently change that underlying activity. Do not continue expanding
recall quizzes or treat the prototype comparison as an accepted product direction.

The latest proposal is **World Missions**: short interactive simulations where
players use geography to solve problems and see consequences. Keep Quiz Arcade
as the recall-practice mode. World Missions should have a distinct purpose.

Suggested first scenario: **Disaster Response**, set in a fictional region after
a storm. Three communities need supplies. Players choose deliveries with boats,
trucks and helicopters, considering terrain, weather, distance and capacity.
The map shows consequences and explains how geography affected each decision.
Success comes from planning useful deliveries, not identifying countries or
capitals. Different conditions/resource limits could support replay.

Possible later scenarios include a wildlife corridor or supplying a remote
research station. Both are still ideas.

## What already exists locally

- Answer-before-travel change: the current expedition answer saves before travel
  to its revealed location. Continuing opens the next question without a flight.
- Find Me on Earth: five clued country mysteries, reveal/explanation, local resume,
  results and unscored revisits.
- Border Dash: three curated seven-country European route puzzles, hints,
  undo/restart and shortest-route comparisons.
- Prototype entries: World Expeditions → Try the new games;
  `/?mode=expeditions&game=mystery` or `/?mode=expeditions&game=borders`.
- Existing expeditions, Daily links and progress were preserved. The prototypes
  use separate owner-scoped browser storage, not cloud or ranked progress.

Relevant code: `src/components/earth-games/`, `src/lib/earth-games/`,
`src/components/expeditions/expedition-workbench.tsx`, and
`e2e/earth-games.spec.ts`. The renderer now permits one- and two-place scenes;
retain that general rendering fix if prototype UI is later retired.

## Verification recorded before the November pause

See [prototype evidence](../testing/EARTH_GAMES_PROTOTYPES.md) for exact scope.
Production build/TypeScript, lint and changed-code formatting passed. Focused
tests passed, including the renderer command boundary. Eight desktop/mobile
Chromium browser checks passed, followed by focused reruns after visual fixes.
Final build recorded: `uqDY__twtESdbPqbf3FFR`. These are historical local results,
not a new test run or production deployment on 2026-11-01.

Human playtesting, independent content review, physical-device/manual accessibility
checks and production rollout were not completed. User feedback now takes priority
over expanding the old prototype plan.

## November workspace checkpoint

All implementation is on disk. At this checkpoint, Git has numerous modified and
untracked files from earlier remediation batches, compact UI/security work and
the game prototypes. This save is a handoff document, not a Git commit or remote
backup. Preserve those changes; do not reset, clean, stash or broadly revert them.
No new application code, deployment or commit was performed for this pause.

Read the relevant installed Next.js documentation before future code changes, as
required by AGENTS.md. Keep the existing Nocturne design identity and persistent
globe unless a later approved design deliberately changes that contract.

## Related records

- [Current status](../STATUS.md)
- [Original replacement draft](EXPEDITIONS_REPLACEMENT_DRAFT.md) — historical;
  superseded in product direction by the feedback above.
- [Prototype design](../../.ulpi/design/earth-games.md)
- [Prototype evidence](../testing/EARTH_GAMES_PROTOTYPES.md)
- [Earlier remediation plan](FINDINGS_REMEDIATION_PLAN.md)

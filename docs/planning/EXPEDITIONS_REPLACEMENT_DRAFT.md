# World Expeditions replacement — draft plan

Status: draft product plan; local prototype implementation authorized. Prepared 2026-10-27.

Implementation update: the owner authorized the playable prototypes after this
draft. Local engineering for batches 1–3 is tracked in
[prototype evidence](../testing/EARTH_GAMES_PROTOTYPES.md), with a
[comparison worksheet](../learner-sessions/EARTH_GAMES.md) for batch 4. The draft
below remains the product decision framework; player validation and selection
of a permanent replacement have not yet occurred.

## Product direction

Feedback from the owner and other players is that World Expeditions is not fun
or educational enough. Treat this as a reason to test a different interaction,
not proof that any proposed replacement will succeed.

Prototype **Find Me on Earth** as the primary candidate and **Border Dash** as
a smaller comparison. Select one through playtesting before replacing the main
navigation entry. Working audience: casual geography learners, including people
who disliked Expeditions; validate difficulty with those participants.

This proposal revises the earlier remediation plan's exclusion of new game
modes in response to the owner's replacement request. Other remediation work
remains tracked separately.

## Prototype A: Find Me on Earth

Five authored mystery-country rounds. A session lasts approximately 3–5 minutes,
as a design target to validate rather than an established measurement.

1. Show one short clue and a neutral globe view.
2. Let the player explore, select a country, and either lock the guess or request
   another clue. Selection alone does not submit.
3. Offer up to three clues, moving from a broad geographical relationship to a
   more identifying clue. Multiple countries may fit early clues; the final
   clue set must identify one supported answer.
4. Lock the answer and reveal the target. Show the selected and correct countries
   together, connect each clue to evidence, and explain one useful relationship.
5. Offer the next mystery. After five rounds, show discoveries and offer a short
   fresh-clue revisit of a missed country, separately from the original score.

**Prototype interaction:** select a country by globe or searchable country list.
The existing globe supplies country-selection events. Arbitrary pin placement
and distance scoring need additional interaction and geography work; defer them
until the country-selection prototype proves appealing. Do not measure country
answers by centroid distance, which can misrepresent large or irregular countries.

**Initial scoring hypothesis:** correct after clue 1/2/3 earns 100/70/40 points;
an incorrect answer earns zero and still receives the full explanation. No timer,
life system or speed bonus. Test whether the clue penalty discourages learning;
adjust or remove it if participants avoid useful clues just to protect a score.

**Educational content:** each round has one learning objective, three sourced
clues, explanation text, a map reveal, accepted country ID, and review metadata.
Vary climate, physical geography, neighbours and human geography. Use specific
evidence rather than cultural stereotypes. Prepare all five rounds for editorial
review; existing expedition text is reference material, not automatically valid
mystery content. Avoid repeating the same answer within the initial session.

**No answer leakage:** no target name in headings, itinerary, accessible labels,
landmark markers, camera movement or travel before submission. Player-requested
search and selection may show their chosen country's name. Reveal animation is
brief and optional; feedback is available immediately without waiting for flight.

## Prototype B: Border Dash

Three curated puzzles with an easy, medium and harder route. Show a start and
destination; players connect them using countries sharing a land border.

- Select an adjacent country to add a move; invalid moves leave the route intact
  and explain why. Allow undo and restart without a time penalty.
- On completion, compare moves with the shortest valid route and accept every
  equally short solution. Show one geographical explanation.
- Provide an optional legal-next-moves hint. The accessible country list supports
  exactly the same moves as the globe.
- Build a small, explicitly sourced adjacency graph for these puzzles. Existing
  Border Quest content contains authored neighbour questions; do not assume it
  constitutes a complete border graph or derive adjacency from visual outlines.
- Use straightforward land-border cases initially. Explicitly define territory
  scope and exclude disputed boundaries, overseas connections and ferry routes
  from the first puzzles. Verify symmetry, connectivity and shortest paths.

## Delivery batches

### Batch 1 — Rules, content and interaction specification

Deliver the five mystery drafts, three puzzle definitions, scoring rules,
review checklist and screen/state specification. Preserve the existing Nocturne
identity and globe-dominant layout. Specify entry, selected answer, extra clue,
reveal, results, resume, loading/error, offline and non-WebGL states.

Exit: every round has an objective and verifiable answer; every puzzle has a
valid graph and solution; the entire play loop can be reviewed before coding.

### Batch 2 — Find Me on Earth playable prototype

Implement a separate round state machine, clue controls, globe/list selection,
answer lock, map explanation, five-round results and local resume. Reuse the
persistent globe, workbench primitives, country IDs and applicable storage
utilities. Keep new session records versioned and separate from expedition runs.

Provide a prototype entry without replacing production navigation. Keep the
initial build local; publishing is a later step. Verify no pre-answer reveal,
duplicate submissions, retry/resume consistency and reduced-motion behavior.

Exit: a complete five-round session works with mouse, touch and keyboard; the
list alternative remains playable if WebGL cannot load.

### Batch 3 — Border Dash comparison prototype

Implement the small curated graph, valid move checking, route display,
undo/restart, optional hint and shortest-route comparison. Reuse the globe and
shared controls without coupling the puzzle rules to the mystery state machine.

Exit: all three puzzles are solvable and alternative valid routes are accepted;
globe and list input produce identical outcomes.

### Batch 4 — Playtest and choose

Prepare a short facilitator script and observation sheet. The owner arranges
5–8 participants, including previous Expedition players and phone users. Alternate
which prototype they try first; observe without explaining how to play unless
they become stuck. Participant contact is not part of implementation.

Record first-round completion, voluntary continuation, hints used, confusing
moments, enjoyment on a 1–5 scale, and a teach-back question. After a short
unrelated activity, ask a new clue/route question testing the same relationship.
Ask which activity they would choose to play again and why.

Provisional decision criteria: at least 4 of the first 5 participants can finish
the first round without coaching, voluntarily choose another round, and explain
one accurate relationship afterward; median enjoyment at least 4/5. Report raw
counts, disagreements and delayed-recall results. This small sample guides an
iteration; it does not establish educational effectiveness statistically.

If neither prototype meets these criteria, revise the rules or feedback and
retest. If one wins clearly, develop that one. Do not automatically ship both.

### Batch 5 — Replace, preserve and verify

Promote the selected game into the World Expeditions navigation slot, with its
own clear name. Update home recommendations, help text and deep links. Preserve
old expedition progress and provide a legacy access path; do not silently convert
old answers into new scores or remove saved history. Review bookmarks, offline
caches, backup/restore and progress reporting before retiring legacy entry points.

Integrate appropriate learning history and missed-location review only after the
new result contract is stable. Keep prototype scores out of ranked leaderboards.
Expand the reviewed content pool after the game loop is validated.

Run focused state/storage tests, content validation, types/lint/build and browser
journeys on desktop and mobile, plus keyboard, screen-reader, reduced-motion,
offline and WebGL-fallback checks. Resolve the currently documented globe-loading
failures before claiming browser acceptance. Record deployment separately from
local verification and retain a reversible navigation switch for rollout.

## Scope boundaries and open hypotheses

First build excludes multiplayer, AI-generated live clues, accounts/cloud sync
changes, timers, global ranking, free-coordinate pins and a large content library.
The existing visual identity stays in place; detailed UI work follows Batch 1.

Country selection versus free pins, clue scoring, round length and preferred
game are hypotheses to test. World Detective remains a possible later direction
if players prefer narrative, but its branching story/content workload is outside
this prototype comparison.

Next proposed action: Batch 1 only, followed by review of the concrete rules,
content and screen states before implementing the playable prototypes.

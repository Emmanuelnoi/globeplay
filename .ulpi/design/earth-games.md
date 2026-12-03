# Earth games prototype handoff

Design read: an exploratory field console where clues and connected routes make
the existing globe the puzzle surface. Direction: technical, using the locked
Nocturne Orbital Console in DESIGN.md. Every screen must read as the same product
if placed side by side. Preserve the existing Radix/shadcn-based Button, dock,
WorkbenchHeader and WorkbenchActions; no new component framework or palette.

## Composition

The expedition library gets a compact “Try the new games” entry with two actions.
Each game uses one bounded compact workbench and the existing globe. A numbered
clue list is a ruled evidence strip, border progress is a wrapping country chain,
and results are a plain list. No hero, card grid, nested cards, decorative badges,
gradient text or new accent. The globe's existing locator is the signature.
Use existing token colors/type/radii and 12/16/24px spacing. At narrow widths stack
controls, wrap route names, preserve dock scrolling and at least 44px targets.
Use text/surface contrast pairs already measured in DESIGN.md (16.64:1 primary,
8.53:1 muted). Keep focus rings and semantic feedback labels.

## Flows and states

Find Me on Earth: intro/start or resume → clue 1 → select country (globe or
search) → another clue (maximum 3) or Lock guess → immediate reveal with selected
and target map positions, all clues explained and sources in a disclosure → Next
mystery → five-round result. Incorrect answers invite a fresh-clue, unscored
revisit from results. Score 100/70/40 for correct at clues 1/2/3; no timer.
Never publish target positions/names to rendered or accessible UI before lock.
At reveal, show the explanation immediately below the heading; repeat the three
clues inside a disclosure so they do not push the learning feedback out of view.

Border Dash: choose one of three named difficulty puzzles → start/goal, route,
country selection → Add country → valid move extends route, invalid move keeps
route and announces reason → completion shows shortest-route comparison.
Allow undo/restart and a legal-next-moves hint. State explicitly that play uses
the listed mainland Europe country set; out-of-set picks are outside this puzzle,
not falsely described as non-neighbours.

Shared: loading saved state; empty/new start; resume; save failure with retry and
in-memory continuation warning; invalid/newer saved data preserved with explicit
start-over action; exit to library; refresh/back/forward; no authentication
dependency beyond existing workbench owner. Store prototype state per owner,
separate from legacy progress; no cloud/rank claims. Local assets work after
normal offline caching. WebGL loading/failure leaves searchable controls usable.

Selection must not submit. Use labelled input and ordinary result buttons, with
aria-pressed for chosen country. Polite status for selection/invalid move, alert
for storage error. Focus a tabindex=-1 heading on round/reveal changes, never on
each selected country. Hints retain focus and announce new text. Keyboard can
complete both games without canvas gestures. No required motion or flights;
reduced motion uses existing engine treatment. Back-to-games/legacy remain clear.

## Engineering contract

Target: delegated nextjs-senior-engineer role. Implement exactly this spec. Theme
the existing design system with our locked tokens; do NOT redesign or reimplement
its components. Parent supplies src/lib/earth-games/model.ts and content.ts.
Engineer owns UI, integration, styling and component/browser tests. Use the
expedition route store lease and selection event for globe presentation, clearing
on unmount. Direct Three mutations are forbidden. Lazy-load game UI through
ExpeditionRoutes, query parameter game=mystery|borders, only when explicitly opened.
Existing expedition/daily deep links keep working. Prototype entry lives in the
library. Preserve uncommitted unrelated work.

## Design preflight

Spec review: one existing accent/type/icon/radius system; zero new visual tokens,
fonts, gradients or banned card patterns. No external inspiration needed because
existing identity is locked. Three task compositions specified; one primary action
per active state. Full keyboard/list alternatives, labelled state feedback and
storage/back/offline states specified. Self-review scores: distinctiveness 3,
hierarchy 3, consistency 4, accessibility 3, state coverage 3, copy 3, restraint 4,
motion 4 (27/32). Revised reveal to immediate feedback, removing travel delay so
the player's deduction remains the focal moment. Implementation screenshots and
runtime accessibility remain verification work, not claimed by this spec.

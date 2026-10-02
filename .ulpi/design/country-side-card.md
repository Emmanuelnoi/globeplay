# Country exploration side card

Every screen must read as the same product if placed side by side.

## Design read

Nocturne Orbital Console, technical/utilitarian. Exploration belongs beside the globe; comparison belongs in the dock. Preserve the locked navy palette, typography, orbital locator and existing Button/Icon system. This supersedes the docked inspector in inline-country-workbench.md; no new inspiration is needed beyond the user's existing screenshots.

## Flow and states

- Globe selection, search selection and table focus show the same single side card in Explore. Search selection selects/focuses only; Add to comparison is explicit, so browsing alone does not accumulate countries.
- Search suggestions remain hidden until the user enters a non-whitespace query. Focusing an empty input or pressing navigation keys must not list initial countries. Clearing the query hides results/status and resets active-descendant state; typed searches keep existing keyboard and pointer behavior.
- Initially show exactly Capital, Population, GDP per capita (USD), HDI / 1. More/Less extends this SAME card with all existing catalog facts and honest packaged-data metadata. Keep the disclosure above extras and reset expansion on country change.
- Country heading and close/clear action; explicit add/remove comparison; no View facts modal, second card, scrim, or focus trap. Clear/Escape returns focus to the globe for globe-selected or URL-restored countries without expanding the dock; search-selected countries return to dock search (revealing it if collapsed). Track the latest selection source independently of discovery history. Escape within card dismisses it; do not capture Escape globally from search/account.
- Bottom dock contains search and comparison table/actions only. Retain max-five replacement/cancel, sort, remove, clear, share, validated URL/history and missing-value rules.
- Hide side card outside Explore, preserve country state and persistent canvas. A collapsed dock does not hide selected facts. Offline/no-WebGL uses the same card. Null indicators remain Not available, zero remains zero; loading boundaries never blocks packaged facts.

## Component and responsive contract

CountryPreview remains a named semantic region (interactive content is not role=tooltip). Mount once in the globe field. Desktop: right-edge anchored card 220px wide (reduced from 280px), 16–24px inset, measured two-column four-fact grid; header/close and More/Less remain reachable. Narrow portrait target 208px (reduced from 264px); retain 176px short-landscape layout. Wrap values without shrinking normal text. Solid locked surface with border/popover shadow, no accent glow. Avoid covering center globe or camera controls; relocate conflicting HUD telemetry rather than layering card and text.

More/Less must be a clearly bordered blue secondary button, not ghost text; preserve its stable header position and 44px target. Add to comparison is a full-width filled blue primary button below the initial facts. When included, use a clearly labeled red outlined Remove from comparison button instead. Bottom table Remove and Clear comparison use the same red outlined treatment, with a subtle tinted danger background and stronger hover feedback, using the existing danger token rather than introducing a new accent. Removal stays immediate, reversible by adding again; preserve descriptive accessible names and focus styles. Disabled/full-set states and explicit replacement remain unchanged. Verify danger/surface text contrast >=4.5:1 with actual rendered states.

At narrow widths, retain a compact inset card inside the globe stage (not inside bottom dock), width no greater than viewport minus 24px. Bound it to available stage height above globe controls, scrolling details internally; avoid document overflow and obscuring navigation. Short landscape may use a slimmer side card with internal scrolling. Expanded details scroll within the same card, not the page. Do not change camera/lighting/engine configuration or crop the canvas to make room.

Keyboard Tab is conventional, 44px close/action targets, labeled More/Less with aria-expanded/controls and visible focus. No automatic focus stealing on globe selection. Close restores the source-appropriate focus; focus stays on disclosure while expanding. Existing primary/surface contrast16.64:1, supporting8.53:1 remains locked. No new nonessential animation; honor reduced motion.

## Preflight and engineering handoff

One side card, four default facts, one search input, four primary modes, five comparison slots. Layout families: spatial field, compact fact list, comparison table. Off-system colors/type/radii zero; no new gradients, decorative cards, numbered kickers, fake freshness or marketing copy. States, keyboard, offline/history, missing-data and small-screen bounds specified. Scores: distinctiveness3, hierarchy4, consistency4, accessibility3, state coverage4, copy3, restraint4, motion3 =28/32. Revision: facts moved from dock to an explicitly requested side card; search no longer auto-adds so exploration and comparison stay separate.

Target nextjs-senior-engineer, existing Radix/shadcn-style primitives. Implement exactly this spec; theme with locked tokens, do not redesign components. Update unit/E2E tests to assert placement, four facts, stable More/Less, explicit comparison addition, collapsed-dock independence, same canvas, no dialogs and desktop/mobile geometry/axe. Main agent verifies visual result and full checks. Keep all UX changes uncommitted; no push/PR or Sprint4.

# Comparison clarity and selection feedback

Every screen must read as the same product if placed side by side.

## Design read and scope

Continue the locked Nocturne Orbital Console: precise measurements and unambiguous geographic state. No redesign, new palette, dependencies, Sprint 4, camera or lighting changes. Existing reference images and DESIGN.md remain authoritative. Use existing Radix/Button/Icon foundations.

## Readability flow

Comparison stays in the bottom dock, search stays inline, and four primary facts stay in the compact globe-side card. Use consistent units and labels between facts and table: Population (people), GDP per capita (USD), HDI (0–1), Life expectancy (years), Happiness (0–10). Compact fact labels may preserve existing short-landscape abbreviations; full accessible labels must retain units.

Add one small native disclosure, “About these indicators”, beside/below comparison context, collapsed by default. This explains population, GDP per capita (economic output per person, not personal income), HDI (health, education and standard of living), life expectancy, and happiness (reported life evaluation). No new floating globe-covering card, header info buttons per column, ranking/winner claims or fabricated methodology. Reference https://hdr.undp.org/data-center/human-development-index and https://www.worldhappiness.report/faq/ for conceptual definitions, not claims of authoritative provenance for our manually curated data.

Retain prominent packaged October 2025/non-live context. This is a catalog snapshot date, not a claim that every indicator describes 2025. Explain source years/coverage vary and estimates may exist. Null stays “Not available”, never a dash or zero; numeric zero stays numeric. Preserve missing-values-last sorting in both directions. Use stable precision in the comparison: whole population/USD, three-decimal HDI, one-decimal life expectancy, two-decimal happiness. Shared helpers/metadata where practical, no forced data migration.

## Selected versus compared

Selected means the single country currently explored. Compared means membership in the up-to-five-country comparison. Selecting never automatically adds to comparison. Avoid “selected” for comparison counts: use “in comparison” throughout dock/table counts. Facts card context should state “Exploring” and, when true, “In comparison”; retain country codes unobtrusively only if space permits.

The selected table row gets the existing blue 3px marker, aria-current and plain text “Exploring”; all table rows are inherently compared. Do not add repetitive decorative badges. Adding/removing should announce the country name and new comparison count politely using the existing announcement mechanism, including replace/clear. Removing the explored country only removes comparison membership, not its facts/selection. Closing facts preserves comparison and existing source-specific focus return.

On the globe use a shape distinction, not a new color: selected solid-blue outline plus a small locator/ring; compared lighter blue outline plus existing dot markers. When the explored country is also compared, retain its dot inside the hollow ring to communicate both states, but omit its duplicate compared outline so the selected outline stays clear. Keep fixed marker/geometry capacity and normal depth occlusion; no allocations on each pointer move. Include a compact two-item legend (locator “Exploring”, dot “In comparison”) in the existing globe controls/context when relevant, without covering facts, shrinking globe, or exposing disabled controls during failure. Accessible legend labels must match actual geometry and stay understandable without color.

## States, accessibility and layout

Cover empty/one/five compared, selected alone/both/not compared, replace, clear, sorting, refresh/back, WebGL unavailable and delayed loading. Disclosure is native details/summary or existing accessible primitive, keyboard/touch usable; it expands inside the dock's bounded scroll area, never enlarges page or covers globe. Preserve 320 portrait and 568 landscape behavior and 44px controls, contrast from DESIGN.md (text16.64:1, muted8.53:1 on surface). No focus theft, live announcement spam, engine reinitialization or new continuous rendering. Honor reduced motion.

Narrow portrait with an open facts card: reserve the free left gutter for a vertical strip of four 44px globe buttons instead of reserving a large bottom band. Keep the 208px card in its right gutter, allowing nearly full field height so all four facts and the add/remove action remain reachable and visible at 320×700 even with comparison expanded. Keep ring/dot legend symbols in the narrow controls strip and retain their full screen-reader text; text remains visible elsewhere in the facts and dock. Controls and facts must not intersect. Ready-only rule; loading/failure stack behavior stays unchanged. Without a card keep normal centered controls. At 568 short landscape keep the existing separate left-controls/right-facts composition.

## Preflight and handoff

One accent, two locked radii, one icon family/two font roles; zero off-system colors, generic glass cards, nested cards, fake data, gradients or decorative badges. Layout remains observation field, side facts and dock/table; four nav items and one add/remove decision. Scores: distinctiveness3, hierarchy4, consistency4, accessibility4, edgecoverage4, copy4, restraint4, motion3=30/32. Revision: use one inline disclosure instead of repeated info controls to reduce clutter; text and shape encode state without color.

Target nextjs-senior-engineer. Implement exactly this spec; theme existing components, do not redesign them. Own production and scoped tests, preserve the dirty tree. Unit tests: null vs actual zero/precision, indicator disclosure, selected row and counts, add/remove/replacement announcements, fixed GPU resource reuse and distinct marker types. Browser tests should verify disclosure and selected/compared state at 320/568, no new overlay or canvas, keyboard and axe. Parent owns stable build/full browser QA and simulated mid-range mobile/slow-network measurement; no physical-device claim. No builds/browser runs concurrently with parent and no commit/push/PR.

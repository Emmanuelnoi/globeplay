# Inline Explore workbench

Status: superseded for single-country placement and search selection by [country-side-card.md](./country-side-card.md). Other inline search/comparison requirements remain valid. Parent: [DESIGN.md](./DESIGN.md).

Every screen must read as the same product if placed side by side.

## Design read and direction

Nocturne Orbital Console, technical/utilitarian. The globe remains a clear observation field; a ruled, non-overlay bottom dock contains country information and actions. Existing dark-blue tokens, Manrope/IBM Plex Mono, Lucide, 6px/12px radii, and orbital selection locator remain locked. No new palette, generic glass panels, nested decorative cards, gradients, numbered kickers, or modal scrims.

User references are the previously supplied dark-blue globe screenshots. No new inspiration intake is required. This feature deliberately replaces the current modal interaction, not the brand.

## User journey

1. Explore opens with a compact bottom toolbar: Explore & Compare title, visible Country or capital label, search icon + input, comparison count, collapse button.
2. Typing opens an inline listbox INSIDE the dock (not a portal/popover above the globe). Arrow Up/Down, Home/End and Enter select; Escape dismisses suggestions without clearing a chosen country. Tab/blur leaves search conventionally. Pointer/touch choose without losing input focus. Empty query can show ten initial countries only while focused.
3. Search selection focuses the persistent globe and adds the country to comparison, preserving existing canonical IDs and URL semantics. Globe click selects a candidate. Either input method shows the same selected-country inspector in the bottom dock.
4. The selected-country preview is the user's requested tooltip, docked to avoid obscuring the globe. It shows exactly four labeled facts: Capital, Population, GDP per capita (USD), and HDI / 1. Country name/code and clear action are separate from that count.
5. More expands facts IN PLACE; Less collapses them. Expanded content contains all eight existing facts plus packaged catalog time zones, coordinates, HDI category/source metadata where useful, with missing values honest. No second card or dialog. Reset expansion when the selected country changes. Keep focus on the disclosure and expose aria-expanded/aria-controls. Add/remove comparison is inline.
6. Compared countries and their details appear immediately in the bottom dock as the existing sortable table. No Compare button opening a dialog. Clear, remove, focus-country, copy-link, and full-set replacement stay in the dock. Five-country limit never silently replaces a country.
7. Collapse retains title/count and toggle. Switching modes preserves comparison/candidate state and the same canvas. URL reload/back restores countries and sorting without recording passive discoveries.

## Components and geometry

- ExploreWorkbench: non-overlay section, toolbar + selected-country inspector + comparison table separated with spacing/rules, not nested decorative cards. Expose a scrollable body when its contents exceed the cap.
- CountrySearch: visible label and Search Lucide icon, at least 44px input, combobox/listbox semantics, active descendant, ten ranked results, selected/already-compared labels. Results have their own bounded height; outer dock scroll preserves access to the table. No network fetch or debounce for the packaged catalog.
- CountryPreview: semantic labeled region (NOT role=tooltip because it contains interactive controls), four-fact definition list, More/Less disclosure, clear and add/remove. Desktop facts flow in a measured strip; small widths use two columns. All details stay in the same dock.
- ComparisonTable: retain native table semantics, units, null-last deterministic sorting, aria-sort, pinned country column and horizontal overflow. Compact 44px actions; no dialog focus trap.
- Workbench bounds: empty toolbar roughly 96–148px, populated content up to min(40dvh,360px), internal vertical scrolling. Flexible minimum-zero globe stage; do not let the table grow the entire page or cover the canvas. Short-landscape layout must preserve at least 45% viewport height for globe; collapse is always reachable. Mobile dock above safe-area bottom navigation; 320px controls wrap into two rows without document horizontal overflow.
- Reuse existing Button/Icon and native labeled input/listbox/table. Keep Radix Dialog only for Account; adding another combobox dependency is unnecessary. No changes to lighting, camera distances, renderer lifecycle or discovery persistence.

## State / edge coverage

| State | Behavior |
|---|---|
| Empty | Input and concise instruction; no empty comparison modal |
| Search loading | Packaged catalog is synchronous; globe loading does not disable search |
| No results | Inline polite status, active descendant cleared, Enter does nothing |
| Partial facts | Not available, never fabricated zero; retain units and October 2025 freshness note |
| Full comparison | Inline pending-country message and explicit replacement choices / cancel |
| Offline / no WebGL | Same search, inspector, table, URL state remain useful |
| Refresh / back | Existing validated URL restore; scene remains persistent on history changes |
| Authentication expired | No impact on anonymous country interactions |
| Clipboard denied | Persistent inline instruction to copy browser URL |
| Reduced motion | No new animation; existing reduced-motion engine behavior unchanged |
| Long names / zoom | Wrap text; table scrolls; input stays labeled and reachable at 320px |

## Accessibility and performance

Conventional Tab order, no focus trapping. Expand/collapse never hides the focused control without first returning focus to the toggle/input. Clear returns focus to search. Live status announces selections and comparison changes once. Search suggestion IDs are stable; pointer activation is not lost to blur. 44px product touch targets, safe-area padding, visible focus outlines. Existing measured contrast: primary panel text 16.64:1; supporting panel text 8.53:1; filled blue button text 6.30:1. Preserve tokens; verify actual states with axe.

Search/inspector/table subscribe only to needed serializable store slices. No canvas initialization effect gains country/search/sort dependencies. Fixed engine outline buffers and marker pool remain intact. Remove inactive modal components instead of retaining dead duplicate paths.

## Preflight and build handoff

Identity / anti-slop / flow-state coverage / focus / motion / responsive constraints: specified and checked. Four primary navigation items; one search field; four initially visible facts; five maximum comparison choices. Layout families: observation field, ruled fact strip, data table. Off-system colors/type/radii: zero. No new visible numbered kickers, emoji, buzzwords or decorative cards. Existing direction is retained because the user explicitly wants that theme.

Scores (0–4): distinctiveness 3; hierarchy 4; consistency 4; accessibility 3; edge coverage 4; copy 3; restraint 4; motivated motion 3. Total 28/32. Revision: docked the selected preview rather than floating an expanded card because the user requires an unobstructed globe; capped the workbench and retained table scrolling instead of letting five rows dominate the screen. Implementation must verify geometry and actual contrast before completion.

Target: nextjs-senior-engineer. Foundation: existing Radix primitives / shadcn-style Button/Icon themed with locked tokens; no new dependencies. Implement exactly this spec. Theme the design system with our locked tokens; do NOT redesign or re-implement its components.

Acceptance: zero search/facts/comparison dialogs or scrims; inline four-fact preview + More/Less; inline search and table; same canvas across search/history/modes; full-set replacement and missing-values rules unchanged; 320px portrait and short landscape geometry; unit + desktop/mobile/browser/axe checks pass. Leave changes uncommitted for user inspection. Do not start Sprint 4, commit, push, or create a PR.

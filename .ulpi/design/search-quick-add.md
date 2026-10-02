# Search quick add

Every screen must read as the same product if placed side by side.

Bind to DESIGN.md: Nocturne Orbital Console, existing navy/blue tokens, Manrope/mono, Button/Icon foundations. Design read: direct comparison intent in the existing inline search, no new panels or globe movement. Existing references suffice; no redesign.

Each result has two distinct actions: country/name explores as before; a small filled blue `+ Add` button adds directly using comparison-store. Hover highlights only this button, not its result row. Keyboard arrow navigation underlines the active country name without filling the row. Show `Added` when included, non-mutating and clearly unavailable. Accessible names include the country. Preserve query and open results on add; never select/focus the globe or show facts. Existing live announcement reports success. Five-country limit uses the current replacement section in the dock; dismiss suggestions and focus that section when blocked so the next action is obvious. No automatic replacement.

Show a trailing Lucide X button named `Clear search` whenever text exists, including whitespace. Clearing resets query/active result, hides suggestions, restores input focus, and never clears exploration or comparison. Reserve input padding so text cannot overlap the 44px clear target. Tab visits Clear before result actions.

Avoid interactive buttons inside listbox options: use a combobox grid popup with country/action cells, correct aria-haspopup/controls/active-descendant semantics and documented arrow/Enter exploration plus Tab access to Add. Focus stays in the search region through keyboard/pointer actions; Escape closes and returns input focus when appropriate, focus leaving region closes. Retain hidden results until typing, empty state, ten-result limit, URL/history persistence, offline/WebGL-unavailable behavior, no new network calls. Repeated Add never duplicates. No disabled focused control disappearing after add.

Result names wrap without squeezing the action; compact button at least 44px touch height/width, existing radius6, accent fill/inverse text and visible focus. Included uses plain `Added`, not green or decorative badge. Preserve Exploring text independently. No new animation, reduced-motion unchanged. At 320px result stays within dock and both actions remain reachable; the dock scrolls, never overlays globe.

Preflight: no new palette/font/radius/icon or banned gradient/glass/nested card; existing contrast targets apply (text16.64:1/muted8.53:1). Two clear actions, all membership/limit/empty/keyboard states specified, no authentication dependencies. Scores: distinctiveness3, hierarchy4, consistency4, accessibility4, states4, copy4, restraint4, motion3 =30/32. Revision: grid popup rather than nested option buttons preserves accessible separate actions.

Handoff: nextjs-senior-engineer using existing Radix/shadcn structure. Implement exactly this spec; do not redesign components. Own country-search.tsx/tests and scoped CSS; update relevant E2E locator semantics and add quick-add E2E covering add without selected card, repeat/Added, limit replacement, keyboard Tab/Enter/Escape and 320px. Read installed Next guide and React skill. Parent owns build/full QA/browser review. Preserve dirty work, no commit/push, no concurrent build/browser runs.

# 6. Build your journey

Bind to [DESIGN.md](../DESIGN.md) and [shared rules](README.md).

> Every screen must read as the same product if placed side by side.

Design read: a learner composes a small geographic comparison route using the same precise atlas tools already used to explore countries.

## Entry and primary flow

In Explore's existing dock, provide “Build your journey” as a secondary disclosure alongside search/comparison, not a fifth mode. Choose three to five distinct countries with existing searchable country catalog → arrange ordered stops → Start journey → inspect each stop's capital and compare it with the previous stop → Next stop → Finish summary. Draft view has one primary Start journey (enabled at 3–5 valid countries); active view has Next stop or Finish journey; summary has Edit journey/Start again with one emphasized action.

Itinerary shows order, country, capital label, and Remove/Move up/Move down actions. Dragging is optional and never the only reorder interaction. Up/down boundaries disable only unavailable movement. At five entries disable additions with “Five countries selected”; still allow search and removal. Duplicate selection is prevented with clear selected state. With zero selections give “Choose 3 to 5 countries”; at one/two state how many remain needed. Returning to Edit preserves valid countries and order; a changed route restarts its visit cursor explicitly when Start is pressed.

## Learning content and precision

Use existing canonical country IDs, capital data, centroid/location metadata and comparison logic. At a stop show country and capital(s), a small comparison against previous stop, and approximate direct geographic distance from a clearly stated shared reference point. Prefer catalog country reference coordinates if verified available; label “Approximate distance between country reference points”, never silently call it capital-to-capital. If genuine verified capital coordinates exist, use “Approximate capital-to-capital distance” consistently. Do not geocode arbitrary names or invent missing coordinates.

Distance uses great-circle calculation with km units and sensible integer rounding; sum the same leg distances for total, with a visible “Direct distances, not travel routes” note. Missing capital is “Capital data unavailable”; multiple capitals follow catalog conventions, not a guessed single political answer. Comparison uses existing supported fields with units/source caveats and no arbitrary rankings. Keep two or three informative rows visible; secondary facts are disclosed.

This is an exploratory custom route, not an authored scored expedition. Do not mint expedition IDs, attempts, scores, ranked results, stamps or cloud sync events. Finishing marks this custom journey finished locally only. Scene route can reveal all selected countries because the learner chose them; do not reuse this exemption in quizzes/authored expeditions.

## Durable local state

Persist a versioned, validated owner-scoped record: canonical ordered country IDs (3–5 for active route; 0–5 draft), draft/active/complete phase, current index and revision/update marker. Storage may use existing metadata conventions but must not impersonate expedition progress. Save each meaningful edit and advance. Device and account owners remain isolated; label “Saved on this device”. Guard asynchronous loads with owner/run generation and clear previous-owner display immediately.

Refresh restores draft/active/complete state. Removed or unknown countries, duplicates, out-of-range cursor, unsupported schema and malformed state cannot crash or generate invalid routes: retain valid safe draft entries when possible and ask to review before Start. Storage failure keeps in-memory work, clearly says it is unsaved and offers Retry. Cross-tab stale revisions must not silently overwrite a newer route; offer Reload saved journey while retaining recoverable current draft. No server writes or automatic identity adoption.

## Scene, state and accessibility

Use engine route/selection commands for chosen country reference points. Focus current stop only on explicit Start/Next/selection, not every reactive update; direct manipulation cancels camera movement. Reduced motion uses instant placement. WebGL failure still supports the complete itinerary/facts/comparison journey. Offline works with bundled catalog. Switching modes pauses the visual route and restores original mode commands; back to Explore resumes saved route without unsolicited camera motion.

`JourneyBuilder`, `JourneyStop` and `JourneySummary` use ruled list/table composition, existing search/buttons and locked tokens. Search input has visible label, selected list announces count, order actions name their country, and removing focused row moves focus to the nearest surviving action/search. Stop transitions focus the heading once. At narrow widths itinerary controls wrap and comparison table scrolls internally; maintain short-landscape globe height and 48px touch targets.

## Acceptance and handoff

- Build, reorder and complete journeys of 3 and 5 countries; prevent 2-country Start, sixth country and duplicates.
- Verify accurate distance basis/units, zero/coincident coordinates, date-line handling, totals, multiple/missing capitals and unsupported comparison values.
- Refresh each phase, fail storage, corrupt schema/IDs/cursor, change owner during load and simulate stale revision; prove no score/stamp/cloud mutations.
- Complete entirely by keyboard and without WebGL; assert route cleanup, persistent canvas and reduced motion. Run shared tests/build and browser checks.

Preflight: inherited 29/32. Revision: custom journeys use distinct local records and explicitly described distance reference points to avoid false scored-progress or travel claims. Target `nextjs-senior-engineer`; implement exactly with existing Radix/shadcn behavior and engine commands.

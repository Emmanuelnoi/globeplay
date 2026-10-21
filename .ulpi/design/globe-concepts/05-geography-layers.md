# 5. Geography layers

Bind to [DESIGN.md](../DESIGN.md) and [shared rules](README.md).

> Every screen must read as the same product if placed side by side.

Design read: the orbital atlas gains readable teaching overlays with explicit limits, rather than pretending simplified shapes are authoritative maps.

## Controls and scope

Explore gets a compact “Geography layers” disclosure with four individually labeled checkboxes: Equator, Climate zones, Time zones, Mountain ranges. Default all off; settings may persist locally as visual preferences, separate from progress. Clear layers is a quiet secondary action. Do not add top-level navigation. Only one concise legend is shown for active layers, in the existing dock/controls area; the globe remains focal.

In Climate Lines and Time Zone Chase, offer “Explore layers” in post-answer feedback/review, opening the relevant layer (climate/equator or time respectively). During unanswered expedition/quiz tasks suppress all geographic overlays that could provide answers, and explain their availability after answering without offering a dead control. Restore the user's Explore preferences when returning to Explore. Layer changes never change scoring or mark discoveries.

## Four useful layers

| Layer | Scene and accessible content | Honesty requirement |
|---|---|---|
| Equator | Thin 0° latitude ring with visible label; text explains Northern/Southern Hemisphere | Real geometric reference, not a country boundary |
| Climate zones | Broad low-opacity latitude bands bounded by tropics/polar circles; matching table of latitude ranges | Label “Broad latitude zones”; explain temperature, altitude, ocean influence and local climate vary; do not claim Köppen classification |
| Time zones | Idealized 15° longitude divisions and UTC-offset teaching labels; accessible offset table | Label “Illustrative solar-time bands”; not civil time-zone boundaries, legal offsets, live local clocks or DST |
| Mountain ranges | Small set of named approximate polylines, e.g. Andes, Rockies, Himalayas, Alps | Label “Approximate range locations”; not elevations, exact boundaries or terrain data |

Use bundled finite coordinates and explicit source metadata for facts/range placement. Implementation must verify any newly authored geography against primary authoritative sources, record links/access date, and avoid unsupported exactness. No network service is required at runtime. Data colors use restrained existing blue/cyan and line/fill styles with text labels; legibility must not rely on color. Avoid red/green climate stereotypes and unlabeled multicolor legends.

## Components

`GeographyLayerControls` owns selected flags, loading/error status, disclosure and legend. Props: available/selected layer IDs, assessment suppression reason, onToggle/onClear. Existing checkbox/disclosure primitives, visible labels and keyboard Space/Enter interactions apply; focus stays on toggle. Short polite “Equator shown” updates only when useful, not on every render.

`GlobeGeographyLayer` engine receives a serializable set of enabled IDs and validated bundled data. Share sphere geometry where possible, use slightly lifted non-pickable surfaces and correct depth rendering; never obscure borders or country selections. Names get a text equivalent in the legend. Layer toggles invalidate once; no continuous animation. Cap geometry/labels per tier and hide far-side labels; low tier keeps complete information in the table even if scene labels are fewer.

## States and access

All off: normal globe and collapsed legend. Loading: retain controls with loading text; independent layer failures show “Layer unavailable” and Retry while others work. WebGL unavailable: controls still expose layer table/descriptions, clearly identifying that globe rendering is unavailable. Offline uses bundled assets. Invalid stored preference drops only invalid IDs. No async owner-sensitive progress is introduced.

At narrow widths checkboxes stack, and legend/table scroll inside the dock. Reduced motion is static, as is normal mode. Mode transition resets effective scene flags without overwriting preferences. Context recovery replays current flags; disposal releases every overlay resource.

## Acceptance and handoff

- All four overlays and corresponding text content are useful, individually toggleable, correctly labeled and clearable.
- Check geometric equator/tropic/polar boundaries, idealized time offset labels including date-line treatment, and valid finite range coordinates.
- Assert assessment suppression and feedback/Explore restoration, no scoring/progress side effects, malformed preference handling, failed individual layer and WebGL fallback.
- Verify multiple layers remain legible, no picking interception, no permanent frame loop, disposal, reduced motion and keyboard/touch usability. Run shared checks.

Preflight: inherited 29/32. Revision: time zones explicitly teach solar divisions, and climate bands explicitly teach latitude zones, preventing false claims about civil time or actual climate classification. Target `nextjs-senior-engineer`; implement exactly with existing components and locked tokens.

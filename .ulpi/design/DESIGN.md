---
project: GlobePlay
register: product
aesthetic_direction: technical
color_strategy: restrained
design_system: Radix primitives + shadcn/ui structure
design_variance: 7
motion_intensity: 4
visual_density: 6
---

# GlobePlay Design Language: Nocturne Orbital Console

Status: locked for the Next.js rebuild  
Register: product  
Foundation: Radix UI primitives + shadcn/ui structure, fully themed by these tokens  
Last verified against: current Angular templates, SCSS, checked-in product GIF, accessibility tests, and product documentation

> Every screen must read as the same product if placed side by side.

## Design Read

Deep-space, cinematic, and instrument-precise. The black globe field owns the frame; electric blue appears only where the interface needs orientation or action.

## Product identity

The [Earth games prototype handoff](earth-games.md) extends this identity with
clue-led mysteries and connected-country puzzles. It preserves the existing
globe and tokens while player comparison determines a replacement for Expeditions.

GlobePlay is an interactive geography observatory, not a generic dashboard. The globe is the primary workspace and the UI is a quiet field console placed around it. The visual language must feel spatial, precise, educational, and calm under prolonged use.

The locked direction is **Nocturne Orbital Console**:

- ink-black astronomical canvas with a cool midnight-blue surface ramp;
- a single electric-blue product accent;
- solid, legible instrument panels with limited translucency only where the globe must remain spatially visible;
- compact controls, measured typography, and data-first hierarchy;
- motion that communicates camera travel, selection, progress, and mode changes rather than decorating the interface.

## Signature

The signature element is the **orbital locator**: a thin electric-blue meridian/latitude crosshair paired with a small coordinate or mode label. It appears in the selected-country marker, panel section markers, loading state, empty states, and marketing imagery. It must not become a repeated decorative badge.

## Inspiration

- User reference, Image 1. Took: ink-black star field, blue-black panels, cool white type, sparse electric-blue edge light, and a globe that visually outweighs every control. Rejected: emoji icons, soft consumer-game typography, pill-heavy navigation, and copying the exact panel arrangement.
- User reference, Image 2. Took only: the compact top boundary, targeting a 56px desktop header so the globe gains vertical room. Rejected: its green/teal palette, red annotation line, and placeholder globe treatment.
- Synthesis: Image 1 defines color and atmosphere; Image 2 defines header proportion. GlobePlay keeps its technical rail, typography, accessibility, and orbital-locator signature.

## Non-negotiable consistency lock

Use exactly:

- one product accent family: electric blue;
- one interface icon family: Lucide;
- two radii: 6px controls and 12px panels/modals;
- one type pairing: Manrope for interface and editorial text, IBM Plex Mono for measurements, timers, coordinates, ranks, and debug/performance data;
- one elevation model: border first, then a soft black shadow; glow only for globe selection/focus feedback;
- one panel composition: title row, optional context row, action/content area, status/footer row.

Do not introduce a second accent for individual features. Quiz, expeditions, comparison, leaderboard, passport, and auth share electric blue. Semantic colors are reserved for meaning: green success, amber warning, rose error, and cyan informational data.

## Tokens

### Color

```css
:root {
  --gp-bg: #020617;
  --gp-bg-elevated: #071127;
  --gp-surface: #0b1730;
  --gp-surface-strong: #102142;
  --gp-surface-hover: #162b50;
  --gp-border: #20345c;
  --gp-border-strong: #345184;

  --gp-text: #f5f7ff;
  --gp-text-muted: #a8b4cc;
  --gp-text-subtle: #7f8da8;
  --gp-text-inverse: #020617;

  --gp-accent: #4b8dff;
  --gp-accent-hover: #79a9ff;
  --gp-accent-active: #2f6fe4;
  --gp-accent-soft: rgba(75, 141, 255, 0.15);

  --gp-success: #34d399;
  --gp-warning: #fbbf24;
  --gp-danger: #fb7185;
  --gp-info: #38bdf8;

  --gp-globe-outline: #4b8dff;
  --gp-globe-country-hover: #79a9ff;
  --gp-globe-country-selected: #4b8dff;
  --gp-globe-quiz-candidate: #38bdf8;
}
```

OKLCH equivalents:

| Role           | OKLCH                      | Hex       |
| -------------- | -------------------------- | --------- |
| Background     | `oklch(12.9% 0.041 264.7)` | `#020617` |
| Elevated       | `oklch(18.3% 0.048 263.5)` | `#071127` |
| Surface        | `oklch(20.9% 0.053 263.3)` | `#0b1730` |
| Strong surface | `oklch(25.3% 0.066 262.2)` | `#102142` |
| Text           | `oklch(97.7% 0.011 274.9)` | `#f5f7ff` |
| Muted text     | `oklch(76.8% 0.037 264.3)` | `#a8b4cc` |
| Subtle text    | `oklch(64.2% 0.044 263.5)` | `#7f8da8` |
| Accent         | `oklch(65.7% 0.183 260.5)` | `#4b8dff` |

Measured contrast targets:

| Pair                                |   Ratio | Use                    |
| ----------------------------------- | ------: | ---------------------- |
| `--gp-text` / `--gp-bg`             | 18.86:1 | primary text           |
| `--gp-text-muted` / `--gp-bg`       |  9.67:1 | supporting text        |
| `--gp-text-subtle` / `--gp-bg`      |  6.03:1 | quiet metadata         |
| `--gp-text` / `--gp-surface`        | 16.64:1 | panel text             |
| `--gp-text-muted` / `--gp-surface`  |  8.53:1 | panel metadata         |
| `--gp-text-inverse` / `--gp-accent` |  6.30:1 | filled primary actions |

Semantic colors may not be used as small text without a contrast check. Pair state icons with labels; never rely on color alone.

### Typography

- Interface/display: Manrope, variable, fallback `ui-sans-serif, system-ui, sans-serif`.
- Data/utility: IBM Plex Mono, fallback `ui-monospace, SFMono-Regular, monospace`.
- Page/product title: 28/34, weight 700, tracking -0.02em.
- Panel title: 18/24, weight 650.
- Section title: 14/20, weight 650.
- Body: 14/21, weight 450.
- Label: 12/16, weight 650, tracking 0.02em; sentence case.
- Data: 12/18 or 14/20, weight 500, tabular numerals.
- Minimum body size: 14px desktop, 15px on narrow touch layouts.
- Dense country measurements retain the existing 12px labels/13px values. Exception: short landscape below 500px high may use 11px/14px compact measurements in the constrained side card; full details remain available by scrolling and expanding, while controls stay 44px.

No all-caps headings except short coordinate/debug labels. Never use emoji as a functional icon. Country flags are content, not icons.

### Space, size, and geometry

- Base spacing unit: 4px.
- Allowed spacing steps: 4, 8, 12, 16, 24, 32, 48.
- Control height: 40px desktop; 44px touch.
- Compact icon button: 40×40 desktop; 44×44 touch.
- Panel padding: 16px compact, 24px standard.
- Panel gap: 12px.
- Maximum readable form width: 440px.
- Desktop side rail: fixed 72px with labelled hover/focus tooltips. It never expands over globe or dock controls.
- Desktop stage header: exactly 56px, with title and orbital label sharing one horizontal line. No second title row.
- Narrow stage header: 52px. Below 440px hide the coordinate eyebrow and visual status copy before truncating the full `World workspace` title; expose Account as a 44px header action.
- Desktop bottom workbench: non-overlay, full available width, 16px vertical padding. The interactive learning docks replace the old fixed 148px strip with content-driven, bounded panels. Each mode has a common header and a task-specific composition, specified in `interactive-learning-docks.md`. Explore contains only search and inline comparison, never the selected-country facts. Bound expanded height to 40dvh (maximum 360px) and scroll internally. Selected-country facts appear in one compact expandable side card within the globe field, not a modal. Tablet/mobile retain bounded dock/table overflow and a constrained facts card within the stage, clear of globe controls. On short landscapes preserve at least 45% of viewport height for the globe by tightening the dock cap.
- Workbench collapse: 56px desktop and 64px mobile, with the title and 44px toggle retained. Persist this preference per mode locally and default first visits to expanded.
- Radius: 6px controls; 12px panels/dialogs. Pills only for tags, status, segmented controls, or avatars.

### Borders, elevation, and translucency

- Default control: 1px `--gp-border`.
- Selected/focused control: 1px `--gp-accent` plus a 2px focus ring with 2px offset.
- Panel shadow: `0 18px 48px rgba(0,0,0,.42)`.
- Popover shadow: `0 12px 32px rgba(0,0,0,.48)`.
- Default panel background is solid `--gp-surface` at 96–100% opacity.
- Backdrop blur is allowed only for the navigation rail, floating country tooltip, transient HUD, and modal scrim. It is not the default card treatment.
- No accent glow on cards or buttons. A restrained glow is allowed for the selected country on the globe and the keyboard focus locator.

### Motion

- Control feedback: 120ms, ease-out.
- Panel enter/exit: 180ms, opacity + 8px translation.
- Mode workbench transition: 220ms; the globe never unmounts or fades out.
- Camera travel: 550–900ms based on angular distance, ease-in-out cubic; cancelable on direct manipulation.
- Success/error confirmation: one 180ms scale/opacity event, no looping.
- Expedition route playback is data motion and may continue while an expedition is active.
- `prefers-reduced-motion`: disable auto-rotation, particle trails, animated camera travel, parallax, and nonessential transitions; replace with instantaneous state changes and static path/selection rendering.

## Component language

### Navigation rail

Use icon + text on desktop, icon-only collapsed with tooltips, and a four-item bottom navigation on small screens. Active state is an electric-blue left rule/underline and stronger surface, not a floating pill around every item. The four modes are Explore & Compare, Quiz Arcade, World Expeditions, and Rankings; narrow visual labels may shorten them to Explore, Quiz, Expeditions, and Rankings while accessible names stay complete. Passport and account progress are supporting destinations inside the account/progress surface, not a fifth primary mode. Account moves to the stage header on mobile.

### Workbench panels

One primary workbench is visible at a time. Desktop placement is bottom center so the globe remains dominant. The initial implementation provides expanded and collapsed states; the mobile sheet may add half/full snap points when its content becomes interactive. Panel titles stay visible when collapsed, and state is remembered independently for each mode.

### Forms and filters

Labels remain visible. Placeholders are examples, not labels. Validation is inline and announced. Selects, dialogs, tooltips, tabs, and menus use Radix behavior; visual styling comes from this document.

### Data tables

Use a strong header row, tabular numerals, sticky first column on narrow widths, explicit units, and horizontal overflow rather than shrinking text. Selected countries use a 3px electric-blue row marker. Sorting communicates field and direction in text and iconography.

### Feedback

Globe loading uses a thin blue progress bar with plain-language stage text (map textures, country boundaries, scene preparation), never the initial fake globe. Progress comes from completed resource/geometry milestones, not a timer; unknown context-recovery progress is indeterminate. WebGL failure has a distinct unavailable message, Retry globe action and working search/comparison fallback, not a stalled progress bar. Errors retain user progress. Empty states teach the next action. Offline and sync status live in a persistent but quiet status area.

## Responsive behavior

Breakpoints describe layout changes, not device brands:

- `< 640px`: bottom navigation; workbench is a bottom sheet; auth/profile inside an account sheet; globe controls align above the sheet; tables scroll horizontally.
- `640–1023px`: compact rail; bottom workbench up to 720px; two-column content only where each column remains at least 280px.
- `>= 1024px`: compact left rail with tooltips, floating account control, bottom workbench up to 1180px.
- `>= 1440px`: globe remains centered in the free viewport, not the whole screen; panel line lengths and widths remain capped.

Landscape mobile must preserve at least 45% of viewport height for the globe. If a panel needs more room, its content scrolls internally.

## Accessibility lock

- Target WCAG 2.2 AA.
- Every interaction is reachable by keyboard; no `role="menu"` for ordinary site navigation—use links/buttons in a `nav` landmark.
- Provide a “Skip to controls” link and a text/table alternative to canvas-only geographic information.
- Canvas has an accessible name and description; the currently focused/selected country is mirrored in an ARIA live region.
- Focus must be visible over both panels and the globe.
- Dialogs trap focus, restore focus, close on Escape unless doing so would lose unsaved work, and expose title/description.
- Pointer targets are at least 24×24 CSS px under WCAG 2.2, with a product target of 40×40 desktop and 44×44 touch.
- Dragging, pinching, and globe gestures always have keyboard/button alternatives.
- Timers expose text and do not announce every decrement. Announce thresholds and state changes only.
- Never make success, correctness, expedition progress, rank, rarity, or selection understandable by color alone.

## Explicit anti-patterns

- No generic glass card on every block.
- No purple/blue marketing gradient.
- No oversized hero typography inside the application workspace.
- No excessive rounded cards, floating pills, emoji controls, or decorative badges.
- No nested cards when spacing, a divider, or a heading creates sufficient hierarchy.
- No route transition that destroys/recreates the globe for a mode change.
- No direct Three.js scene mutation from presentational React components.
- No visual redesign that reduces the globe below the primary hierarchy level.

## Design preflight

| Axis                     | Score (0–4) | Evidence                                                                    |
| ------------------------ | ----------: | --------------------------------------------------------------------------- |
| Product identity         |           4 | named direction, product register, globe-first invariant, signature locator |
| Design-system fit        |           4 | Radix/shadcn behavior mapped to locked product tokens                       |
| Information architecture |           4 | one persistent globe, one active mode, explicit panel hierarchy             |
| Interaction completeness |           4 | keyboard, pointer, touch, reduced-motion, loading/error/offline behavior    |
| Responsive design        |           4 | concrete rail, sheet, table, and landscape rules                            |
| Accessibility            |           4 | WCAG 2.2 AA targets and canvas alternatives defined                         |
| Anti-slop compliance     |           4 | specific bans and disciplined use of translucency, radius, accent, icons    |
| Implementation readiness |           4 | exact tokens, dimensions, motion timings, and component rules               |

## Interactive learning docks amendment (2026-10-08)

The user requests a more creative and approachable presentation of information and statistics for all four primary modes. Keep the Nocturne Orbital Console identity; change composition and interaction substantially. A **learning ribbon** connects a meaningful measurement to the next useful action, rather than displaying unexplained numbers. Ruled data, a format chooser, a connected route itinerary, and a ranking board provide variation within this identity. The orbital locator remains the product signature.

Reference provenance: opening https://www.globeplay.world/ was rejected by browser approval because access was declined. No live-site visual review is claimed. The local Angular source in `../3d-global-dashboard` was inspected: game-hub template, stats-panel template, leaderboard template and globe template. Took visible format choices, descriptive difficulties, grouped real statistics, progress feedback and directly selectable ranking periods. Rejected emoji controls, duplicate modal statistics, generic equal cards, and the old panel arrangement. Synthesis: task-specific interactive instruments within the existing persistent-globe workspace, with progressive disclosure for secondary history and recovery.

Dock tokens are existing tokens only: surface/elevated/strong, foreground/muted/accent, Manrope and IBM Plex Mono, 4/8/12/16/24/32 spacing, 6px controls and 12px panel geometry, 120ms control feedback and 180ms disclosure feedback. Numeric emphasis may use the existing 28/34 display role. Desktop expanded cap: min(44dvh, 400px), mobile cap: 42dvh; short landscape cap: 40dvh. Retain explicit existing expedition full-height mode on portrait only. Collapsed: 56px desktop, 64px narrow. Target new controls 48px on touch, 44px desktop. Content scrolls within the dock; header stays visible. No fixed overlay over the globe, no canvas remount. These rules supersede earlier dock height/composition rules; the country side-card stays in the globe.

### Visual information revision

After user review, learning docks prioritize labelled Lucide controls, authentic SVG coverage/route graphics, and ruled semantic data tables. Default visible prose is limited to one short instruction per task plus necessary live safety/status text. Secondary explanations use disclosure. Tables and charts are alternate views of the same country data, never duplicated stacks. Quiz/Ranking selectors have one visible control per setting. See the Revision 2 section of `interactive-learning-docks.md` for the implementation contract.

### Minimal account entry

Account entry uses a narrow single-column form with one primary action and quiet secondary links. No stacked navigation tabs, explanatory callout or decorative header. Existing authenticated sync and ownership safeguards remain visible. See `minimal-login.md` for flows and component rules.

### Minimal signed-in account

Signed-in account uses one identity row with Sign out, a ruled cloud status section and maintenance disclosures. Profile editing and account data are secondary. Sync setup retains explicit ownership selection and unchecked future-progress consent. See `minimal-signed-in.md`.

### Header achievement notices

Earned notices now sit inline in the top navigation before globe status, using a Lucide trophy, short name and X dismiss action. Preserve durable acknowledgement and retry. Narrow notice-bearing headers may use two compact rows; no extra bottom row or dock shrink. See `header-notification.md`.

The user authorizes a restrained amber accent for the header notification card: derive its dark tint and border from the existing warning token and elevated surface. This earned-notice exception keeps all primary navigation and controls electric blue; it adds no palette family or animation.

### Angular-inspired quiz flow

Quiz setup uses visible difficulty choices and a question-count slider; play uses a circular timer, explicit selection/confirm/clear, and optional automatic feedback advancement. Results lead with replay and globe return. All persistence, pause and ownership boundaries remain. See `angular-quiz-flow.md`.

### Compact workbenches amendment (2026-10-23)

The user requests substantially shorter, minimalist bottom cards across all four modes. [compact-workbenches.md](compact-workbenches.md) supersedes earlier dock composition and expanded caps: content-driven resting height, a single compact header, grouped horizontal controls, and labelled disclosure for secondary details. Target 180–240px resting desktop for Explore/Quiz/Rankings, up to 280px for the expedition manifest, with expanded content bounded to min(36dvh, 320px) desktop or min(40dvh, 360px) narrow; preserve explicit full expedition view. Keep existing identity, readable type, touch targets, semantic controls and truthful ownership/sync states. Do not achieve compactness merely by clipping content.

### Learning entry amendment (2026-10-26)

[learning-entry.md](learning-entry.md) adds a compact suggested activity, guest-accessible Your learning navigation and capability-aware Rankings visibility. Preserve the compact dock and all ownership/save guards; use existing Passport, quiz recovery/history and journey previews. Device progress is not combined with account totals. The server-rendered workspace starts in its requested mode.

### Learning quality amendment (2026-10-27)

[learning-quality.md](learning-quality.md) adds device-local delayed review with explicit saved feedback, separate recall measures, and indicator source/year disclosures. Preserve the compact frame, persistent task actions, source ownership and practice-scoring boundaries. No new visual identity or learner-facing implementation badges.

### Answer before expedition travel (2026-10-27)

Questions precede travel to their location. Save the answer, then reveal/fly to that answered stop, then show feedback. Continue opens the next question without destination labels or pre-answer movement. Keep the existing Nocturne controls, skip/reduced-motion alternatives, persistent footer, save/ownership guards and one globe. See [acceptance](../../docs/testing/EXPEDITION_ANSWER_BEFORE_TRAVEL.md); this supersedes earlier flight-before-next-question sequencing.

# Nocturne Blue Theme and Compact Globe Header

Status: implementation-ready  
Parent design language: [DESIGN.md](./DESIGN.md)  
Engineering handoff target: `nextjs-senior-engineer`

> Every screen must read as the same product if placed side by side.

## Outcome

Replace the green/teal reading of the current Sprint 1 shell with the locked Nocturne Orbital Console palette from `DESIGN.md`. Reduce the desktop stage header to 56px and the desktop workbench to 148px so the globe gains vertical space without reducing navigation clarity, accessibility, or the workbench contract.

The reference split is strict:

- Image 1 controls color, atmosphere, contrast, and globe dominance.
- Image 2 controls only the compact top-bar proportion marked by the user.
- Neither image controls product copy, emoji usage, navigation structure, or component behavior.

## Flow: enter and use the workspace

### Goal

Let a learner arrive in any workspace mode and immediately perceive the globe as the primary surface.

### Entry points

- `/` and `/?mode=explore`: Explore & Compare active.
- `/?mode=quiz|expeditions|rankings`: corresponding mode active.
- Browser back/forward: restore mode without remounting the globe.

### Steps

1. Render the blue-black shell, 56px desktop header, rail, globe stage, and active workbench with stable geometry.
2. Use electric blue for product focus, selection, navigation, and the orbital locator only.
3. Keep success green, warning amber, danger rose, and informational cyan reserved for semantic meaning.
4. On mode change, retain the same header and stage dimensions. Only workbench content changes.
5. At narrow widths, switch to the existing bottom navigation and a 52px header. Hide secondary status copy before shrinking the stage.

### State behavior

| State | Required treatment |
|---|---|
| Initial/loading | Blue orbital locator and named loading stage on the ink-black field; geometry does not jump. |
| Empty/placeholder | Globe remains the focal point; copy explains the next action without decorative cards. |
| Ready | Electric blue identifies active mode and globe interaction. No teal or green product accent remains. |
| Success | Green is paired with an icon and label; it never becomes the ambient theme. |
| Warning/error | Amber or rose plus text and icon. Preserve the blue shell. |
| Offline/degraded | Retain layout and palette; show a quiet labeled status. |
| Reduced motion | Remove nonessential transitions and glow animation; preserve static blue focus/selection. |
| Forced colors | Use system colors and 2px boundaries for globe, active nav, and focused controls. |

### Edge cases

- At 200% zoom, header content may truncate secondary telemetry but must not wrap into a second row.
- Long localized titles truncate or move to an accessible tooltip; header height stays fixed.
- At 568px landscape height, the globe stage retains at least 45% of the viewport.
- The workbench scrolls internally or collapses before the globe is reduced.
- Browser refresh and back/forward retain current mode and visual geometry.

## Component: `StageHeading`

### Purpose

Provide workspace identity and quiet status in one compact horizontal instrument bar.

### Contract

- Desktop height: exactly 56px.
- Mobile/narrow height: exactly 52px.
- Content: orbital coordinate label, `World workspace` title, and shell status on one row.
- The title remains the page `h1`; visual compaction must not change heading semantics.
- The left group may use a divider between coordinate and title. It must not create a second line.
- The lower boundary uses `--gp-border`. No red line ships; the red line in the reference is an annotation.

### States and interaction

| State | Visual | Behavior |
|---|---|---|
| Default | Elevated midnight surface, quiet border, white title | Static landmark heading |
| Online | Semantic green dot plus `Shell online` | Status text visible at desktop widths |
| Offline | Warning icon plus `Offline` | Announced only on state change |
| Narrow | Status label visually hidden; accessible text retained | Header remains one row |
| Focus target | Electric-blue 2px focus outline | Used when skip navigation lands on the workspace |

### Accessibility

- Preserve the `h1` and readable text order.
- Do not rely on the status dot alone.
- Status changes use the existing polite live region, not repeated announcements from the header.
- Minimum touch targets remain 44px where the header later gains interactive controls.

## Component: `GlobeStage`

### Visual changes

- Replace teal ambient glow, borders, grid lines, land tint, and active control color with the locked electric-blue ramp.
- Keep the center predominantly black. Blue occupies edges, locators, interaction feedback, and a restrained atmospheric falloff.
- Increase usable stage height by the 18px recovered from the old 74px header.
- Let the globe consume the recovered space: use a responsive desktop diameter capped near 680px while preserving safe clearance from the header, workbench, and controls.
- Keep the mobile globe capped near 390px and allow the stage—not the artwork—to absorb very short viewport constraints.
- Star-field texture, when the actual engine lands, remains sparse and low-contrast like Image 1. It is not part of this CSS placeholder change.

### Performance

- Changes are token and CSS driven. Add no runtime theme provider, animation library, image payload, or render-time color calculation.
- Keep static decorative values in CSS and avoid new React state or effects.

## Component: `ModeWorkbench`

### Purpose

Keep the active mode, key metric, and primary action visible in a compact instrument strip while returning more height to the globe.

### Desktop contract

- At viewport widths above 1000px, the workbench is exactly 148px tall.
- Use 16px vertical padding and retain the existing three-column layout.
- Preserve all current type sizes, copy, icons, divider, button height, and accessible order.
- Vertically center each column. Do not hide or truncate the description, metric label, status explanation, or primary action.
- The upper boundary uses the existing `--gp-border`; the red reference line is an annotation and does not ship.

### Tablet and mobile contract

- At 1000px and below, height remains content-driven because the action region wraps to a second row.
- At 720px and below, retain the existing stacked composition and touch targets. Do not force the 148px desktop height.
- In short landscape layouts, internal workbench scrolling or collapse takes priority over shrinking the globe below 45% of viewport height.

### States and accessibility

- All mode states share the same desktop height so mode changes do not move the globe.
- Add an explicit 44px minimum toggle with `aria-expanded` and `aria-controls`. Expanded desktop height remains 148px; collapsed desktop height is 56px. On mobile the collapsed sheet is 64px and expanded height remains content-driven.
- Persist expanded/collapsed state independently for each mode in local storage. The first visit defaults to expanded; storage failure must not break rendering.
- When collapsed, keep the active mode title and toggle visible and remove hidden details from keyboard and screen-reader traversal.
- Loading, empty, warning, and error copy must fit the same layout or scroll inside its content region.
- DOM order and keyboard order remain unchanged.
- Focus outlines must remain fully visible inside the compact boundary.

## Component: `PrimaryNavigation`, panels, buttons, and dialogs

- Replace all product teal usage with semantic accent tokens. Never use raw color values inside components.
- Active navigation uses electric-blue text/border with blue-soft surface.
- Filled primary actions use electric blue with ink text; secondary controls remain blue-black with cool-white text.
- Focus rings are electric blue across navigation, workbench, dialogs, and system/legal pages.
- Panels use the midnight ramp and blue-tinted borders. No purple cast, gradient text, universal glassmorphism, or green ambient glow.
- Semantic success icons remain green only where the content actually means success.
- Below 720px, the bottom navigation contains exactly four equal-width mode destinations with concise visual labels: Explore, Quiz, Expeditions, and Rankings. Their accessible names retain the full product labels.
- Account remains in the desktop rail and moves to a 44px header action on mobile; it does not compete with the four primary modes in the bottom navigation.
- At widths below 440px, hide the coordinate eyebrow and visual shell-status copy before truncating `World workspace`. The full page title must remain visible at 320px.
- Workbench primary actions use the filled electric-blue treatment. Disabled or secondary controls remain outlined.

## Product copy contract

- Shipped UI describes what the learner can do now. Do not expose sprint numbers, roadmap timing, implementation notes, “planned,” or “staged.”
- Globe preview label: `World view`; accessible image name: `Stylized globe preview centered on Africa and Europe`.
- Explore status: `Select countries on the globe or search by name.` Metric label: `country profiles`.
- Quiz status: `Choose a quiz format and difficulty.` Metric label: `quiz formats`.
- Expeditions status: `Choose a journey to explore its stops.` Metric label: `curated routes`.
- Rankings status: `Compare daily, weekly, and all-time results.` Metric label: `ranking periods`.

## Responsive acceptance

| Viewport | Acceptance |
|---|---|
| 390×844 | 52px header, four-item bottom navigation, mobile account action, complete title, globe controls reachable |
| 768×1024 | compact rail, 56px header, globe remains dominant |
| 1440×900 | 56px header and 148px workbench; stage visibly gains height; workbench does not cover controls |
| 1920×1080 | globe centered in free viewport; line lengths and panel widths remain capped |
| 568px landscape height | at least 45% viewport height remains available to the globe |

## Testing and evidence

- Update component/browser assertions only where the header geometry or theme token contract changes.
- Run formatting, type-checking, lint, unit/component tests, production build, and Playwright smoke tests.
- Capture desktop evidence at 1440×900 and mobile evidence at 390×844.
- Confirm computed `--accent` is `#4b8dff`, `.stage-heading` is 56px desktop and 52px narrow, `.mode-workbench` is 148px above 1000px, and no legacy teal hex/RGB values remain in production CSS.
- Verify workbench collapse, per-mode persistence, 320px title visibility, four-item mobile navigation, mobile Account access, and absence of roadmap/development copy.
- Run axe checks, keyboard navigation, reduced motion, forced colors, and 200% zoom spot checks.

## Explicit anti-slop gate

- No purple-blue gradient, gradient text, glass cards everywhere, decorative badges, emoji controls, or nested cards.
- No new primary destinations or hidden navigation. The mobile Account relocation and workbench collapse follow the locked information architecture in `DESIGN.md`.
- No green product accent. Green appears only for success/online semantics.
- The globe remains the one focal point. Blue edge light supports it rather than competing with it.

## Design pre-flight

All required boxes pass:

- Identity lock: one blue accent, one radius scale, Lucide icons, Manrope + IBM Plex Mono, zero off-system values.
- State coverage: initial, loading, ready, semantic feedback, offline, reduced motion, and forced colors are specified.
- Accessibility: recorded contrast ratios pass AA; keyboard focus, status labels, zoom, and touch targets are covered.
- Layout: globe-first hierarchy, compact one-row header, compact desktop workbench, rail, and stage remain distinct regions.
- Cognitive load: four primary mobile modes, one supporting Account action, and one active workbench remain clear.

Self-critique: distinctiveness 4, hierarchy 4, consistency 4, accessibility 4, state coverage 3, copy quality 4, restraint 4, motion motivation 4. Total 31/32. No axis is 2 or lower; no revision is required.

## Build handoff

- Target: `nextjs-senior-engineer`.
- Design system: Radix primitives composed through the existing shadcn-style wrappers.
- Setup: retain current packages and map CSS/Tailwind semantic tokens to the revised values in `DESIGN.md`.
- Instruction: Implement exactly this spec. Theme the design system with our locked tokens; do NOT redesign or re-implement its components.
- Scope: priority UX pass covering narrow-header legibility, four-item mobile navigation, mobile Account access, responsive globe scale, production-facing copy, filled primary actions, accessible persisted workbench collapse, and affected tests/evidence.

### Acceptance criteria

- [ ] The shipped shell reads blue-black/electric-blue, not green/teal.
- [ ] Green is used only for semantic success or online status.
- [ ] Desktop stage header is 56px; narrow header is 52px; content remains one row.
- [ ] Desktop workbench is 148px above 1000px and remains content-driven at tablet/mobile widths.
- [ ] Each mode's workbench can collapse accessibly to 56px desktop/64px mobile and remembers its state locally.
- [ ] At 320px the full `World workspace` title remains visible; Account is reachable in the header and the bottom navigation has four equal mode items.
- [ ] The globe visibly uses the added desktop stage area without overlapping controls or the workbench.
- [ ] Primary workbench actions are filled electric blue and all roadmap/development copy is replaced with user-facing language.
- [ ] The globe receives the recovered vertical space at every desktop viewport.
- [ ] Existing navigation, URL state, workbench, dialogs, and accessibility behavior remain intact.
- [ ] No raw legacy teal values remain in production CSS.
- [ ] Clean quality, unit/component, build, and browser suites pass.
- [ ] Desktop and mobile screenshots verify the intended hierarchy and reference fidelity.

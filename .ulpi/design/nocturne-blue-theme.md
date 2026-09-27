# Nocturne Blue Theme and Compact Globe Header

Status: implementation-ready  
Parent design language: [DESIGN.md](./DESIGN.md)  
Engineering handoff target: `nextjs-senior-engineer`

> Every screen must read as the same product if placed side by side.

## Outcome

Replace the green/teal reading of the current Sprint 1 shell with the locked Nocturne Orbital Console palette from `DESIGN.md`. Reduce the desktop stage header to 56px so the globe gains vertical space without reducing navigation clarity, accessibility, or the workbench contract.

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
- Preserve the existing minimum viewport and responsive sizing; do not enlarge the placeholder past safe workbench overlap.
- Star-field texture, when the actual engine lands, remains sparse and low-contrast like Image 1. It is not part of this CSS placeholder change.

### Performance

- Changes are token and CSS driven. Add no runtime theme provider, animation library, image payload, or render-time color calculation.
- Keep static decorative values in CSS and avoid new React state or effects.

## Component: `PrimaryNavigation`, panels, buttons, and dialogs

- Replace all product teal usage with semantic accent tokens. Never use raw color values inside components.
- Active navigation uses electric-blue text/border with blue-soft surface.
- Filled primary actions use electric blue with ink text; secondary controls remain blue-black with cool-white text.
- Focus rings are electric blue across navigation, workbench, dialogs, and system/legal pages.
- Panels use the midnight ramp and blue-tinted borders. No purple cast, gradient text, universal glassmorphism, or green ambient glow.
- Semantic success icons remain green only where the content actually means success.

## Responsive acceptance

| Viewport | Acceptance |
|---|---|
| 390×844 | 52px header, bottom navigation, no wrapped header, globe controls reachable |
| 768×1024 | compact rail, 56px header, globe remains dominant |
| 1440×900 | 56px header; stage visibly gains height; workbench does not cover controls |
| 1920×1080 | globe centered in free viewport; line lengths and panel widths remain capped |
| 568px landscape height | at least 45% viewport height remains available to the globe |

## Testing and evidence

- Update component/browser assertions only where the header geometry or theme token contract changes.
- Run formatting, type-checking, lint, unit/component tests, production build, and Playwright smoke tests.
- Capture desktop evidence at 1440×900 and mobile evidence at 390×844.
- Confirm computed `--accent` is `#4b8dff`, `.stage-heading` is 56px desktop and 52px narrow, and no legacy teal hex/RGB values remain in production CSS.
- Run axe checks, keyboard navigation, reduced motion, forced colors, and 200% zoom spot checks.

## Explicit anti-slop gate

- No purple-blue gradient, gradient text, glass cards everywhere, decorative badges, emoji controls, or nested cards.
- No redesign of the navigation architecture or workbench behavior.
- No green product accent. Green appears only for success/online semantics.
- The globe remains the one focal point. Blue edge light supports it rather than competing with it.

## Design pre-flight

All required boxes pass:

- Identity lock: one blue accent, one radius scale, Lucide icons, Manrope + IBM Plex Mono, zero off-system values.
- State coverage: initial, loading, ready, semantic feedback, offline, reduced motion, and forced colors are specified.
- Accessibility: recorded contrast ratios pass AA; keyboard focus, status labels, zoom, and touch targets are covered.
- Layout: globe-first hierarchy, compact one-row header, rail, stage, and workbench remain distinct regions.
- Cognitive load: four primary modes and one active workbench remain unchanged.

Self-critique: distinctiveness 4, hierarchy 4, consistency 4, accessibility 4, state coverage 3, copy quality 4, restraint 4, motion motivation 4. Total 31/32. No axis is 2 or lower; no revision is required.

## Build handoff

- Target: `nextjs-senior-engineer`.
- Design system: Radix primitives composed through the existing shadcn-style wrappers.
- Setup: retain current packages and map CSS/Tailwind semantic tokens to the revised values in `DESIGN.md`.
- Instruction: Implement exactly this spec. Theme the design system with our locked tokens; do NOT redesign or re-implement its components.
- Scope: design-token migration, compact stage header, affected visual tests/evidence, and no unrelated feature work.

### Acceptance criteria

- [ ] The shipped shell reads blue-black/electric-blue, not green/teal.
- [ ] Green is used only for semantic success or online status.
- [ ] Desktop stage header is 56px; narrow header is 52px; content remains one row.
- [ ] The globe receives the recovered vertical space at every desktop viewport.
- [ ] Existing navigation, URL state, workbench, dialogs, and accessibility behavior remain intact.
- [ ] No raw legacy teal values remain in production CSS.
- [ ] Clean quality, unit/component, build, and browser suites pass.
- [ ] Desktop and mobile screenshots verify the intended hierarchy and reference fidelity.

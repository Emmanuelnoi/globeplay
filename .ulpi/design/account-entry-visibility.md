# Account entry visibility

Parent: DESIGN.md. Direction: Nocturne Orbital Console, technical product register.
Every screen must read as the same product if placed side by side.

Design read: keep the globe dominant and make account access a dependable instrument, not an onboarding-only action.

## Flow and states

At every viewport expose one durable Account entry, independent of authentication, dismissed onboarding, dock collapse, offline status, or WebGL failure. Activate with pointer, Enter or Space; existing Radix dialog handles loading, signed-out, signed-in, disabled/error states, Escape and focus restoration. Do not auto-open or change auth/deletion configuration.

## Components and layout

Diagnose the desktop rail account placement before changing it. It must remain inside the viewport and clear of the Next development indicator. Keep rail fixed at 72px, icons Lucide, account name accessible, muted text at existing DESIGN.md contrast. Prefer using the existing header Account control on desktop too if that provides reliable visibility without rail overlap. Header height stays 56px desktop / 52px narrow; control stays 44px and shares the existing action group. Do not add new colors, radii, shadow, animation or dependencies. If header becomes the universal control, hide/remove the duplicate rail entry and retain exactly one keyboard entry at each breakpoint. Preserve trigger-focus restoration and the persistent globe.

## Acceptance / preflight

Header/title/globe layout unchanged apart from account entry. One usable entry at 390, 768 and 1306px, short height and 200% zoom. No overlap with status or clipping. Visible focus, name Account, pointer and keyboard activation, correct dialog focus return. Regression checks cover layout visibility plus existing account trigger tests; browser QA may be deferred only if browser control remains unavailable, and must not be claimed passed. Identity/anti-slop counts: 0 new off-system values/fonts/colors/layout patterns; one existing secondary action, no decorative motion. Scores: consistency 4, restraint 4, hierarchy 3, accessibility 3, state coverage 3, copy 3, distinctiveness 3, motion 4 = 27/32. Spec gate passed; implementation/browser verification remains required.

## Build handoff

Target nextjs-senior-engineer. Implement exactly this spec using existing Radix/shadcn primitives and locked tokens; do not redesign or re-implement components. Add focused tests and report visibility cause. Do not touch secrets, run destructive account acceptance, commit, or push.

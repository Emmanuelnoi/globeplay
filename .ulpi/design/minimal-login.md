# Minimal account entry

Every screen must read as the same product if placed side by side.

## Design read

A quiet sign-in form over the globe. Retain the locked technical Nocturne Orbital Console identity, with low visual density and no ornamental content. The existing globe supplies spatial identity; do not add a hero, badge, illustration, gradient or nested card. This feature binds to DESIGN.md and uses existing Radix dialog/Button primitives, Manrope, surface/text/accent tokens and 6/12px radii. No new dependencies.

## Composition and flows

Keep the existing dialog and its focus restoration. Set account-view width to 440px maximum (viewport minus32px); Passport may retain its current wider width. Padding24 desktop/16 mobile. Single title 'Account' with accessible-only description 'Sign in or manage your account. Your progress stays on this device unless you enable sync.' Remove eyebrow, long introductory paragraph and diagnostics callout. Replace the two large account/passport tabs with one quiet text action to Passport near the footer; Passport view has title Passport and Back to account action. Keep privacy/accessibility links, compact and subordinate.

Guest form: heading 'Sign in' (18px), labelled Email and Password fields stacked, short Forgot password? text button beside password label, full-width primary Sign in button, muted divider 'or', full-width secondary Continue with Google, final line 'New here? Create account'. No three-way form tabs. Controls48px on touch, at least44px desktop. Fields use existing tokens and visible focus. One filled primary action, no field-leading decorative icons. Keep local note to 'Progress stays on this device. Cloud sync is optional.' with expanded explanation only if necessary in existing authenticated sync flow.

Create account: heading Create account, Email/Password fields, existing password length rule and email confirmation guidance, primary Create account, secondary Google, Back to sign in link. Reset: heading Reset password, one sentence 'Enter your email to receive a reset link.', Email only, Send reset link primary, Back to sign in. No Google in reset. Switching states clears stale feedback and moves focus to new heading or first field; no credential persistence. Existing password clearing, submit locks, request handlers and auth state transitions stay intact.

Signed-in: retain profile editing, progress/sync ownership gates, export/deletion behavior and sign out. Apply only restrained spacing; do not redesign or hide warnings. Loading: concise live checking copy. Disabled: retain explanation local play works. Error: retain visible retry. Feedback remains announced and focused. Errors/offline/failed requests stay visible, passwords are cleared as before. Closing/refreshing discards form drafts; existing session restoration unchanged. Back to sign in returns to sign-in view without submitting. Browser navigation/auth callbacks unchanged.

## Accessibility and responsive

Native labels/autocomplete/validation preserved. Secondary buttons type=button, distinct accessible names, busy-disabled where currently appropriate. No nested interactive elements inside labels. Dialog title/description IDs stay valid, trap/Escape/return focus remain Radix-owned. All links/buttons keyboard reachable with visible focus. Short viewport scroll inside dialog,320px screen no horizontal overflow; footer wraps. Reduced-motion inherited, no new motion. Existing contrast pairs: primary text/surface16.64:1, muted/surface8.53:1, inverse/accent6.30:1. Keep focus/field borders existing strong tokens.

## Preflight and handoff

Zero off-system colors/fonts, fake data, new ornamental graphics, nested cards, gradients or numbered eyebrows. Two fields max, one primary action, secondary navigation visually subordinate. Single-form layout exempt from multi-section three-layout rule. Signature provided by surrounding globe and existing blue focus locator. Retains all auth/error/ownership semantics. Counterfactual: this compact dark surface belongs to GlobePlay's existing console rather than a new marketing identity. Scores: distinctiveness3, hierarchy4, consistency4, accessibility3, states4, copy4, restraint4, motion3=29/32. Revised navigation to footer links to eliminate two competing tab rows. Visual acceptance pending user review; do not claim browser validation.

Delegate to nextjs-senior-engineer: implement exactly this spec using existing Radix/shadcn structure and locked tokens, do not redesign primitives. Scope account-panel.tsx, account-dialog.tsx and scoped styles only. Read local Next use-client/CSS guides before coding. No auth service/store changes, no dependencies, no secret files, no commit. Do not add or run tests for this request. Format and inspect source diff; root reviews. Preserve all previous uncommitted dock work.

## Text reduction after user review

The user still finds the form too wordy. Default guest entry shows only Sign in heading, Email/Password labels, Forgot password?, primary Sign in, secondary Google, Create account and a quiet More disclosure. Hide the outer Account title visually (retain Radix accessible title); the inner form heading is the single visible title. Remove guest local-progress note, reset explanatory sentence, New here? prefix and visible 'or' divider text. Use spacing with one separator only if needed. Google button has visible 'Google' and full accessible name 'Continue with Google'. Keep password requirements only in sign-up and necessary state errors/feedback. Group Passport, Privacy and Accessibility in a native details disclosure labelled More; Passport view exposes Back to account directly. Preserve authenticated sync explanation/controls. Do not replace labels with ambiguous icons or placeholders. Retain existing touch targets/focus. No new UI library, assets or motion. This revision supersedes earlier visible guest copy/footer arrangement. Design preflight remains29/32 with8 concise initial labels/actions,2 fields,one primary and no introductory paragraphs. Implement via minimal_login engineering agent; root runs scoped static checks only.

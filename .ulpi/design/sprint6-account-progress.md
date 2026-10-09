# Sprint 6: Account progress and data controls

Every screen must read as the same product if placed side by side.

## Design read and lock

Nocturne Orbital Console: personal learning instruments, not a social dashboard. Technical/utilitarian direction, existing Radix/shadcn structure, Manrope and IBM Plex Mono, blue action tokens, 6px controls/12px modal, 4px spacing scale. Preserve the globe and existing Account dialog. References are the owner's already-recorded blue globe screenshots; no new inspiration URLs or identity changes. Counterfactual: this is a geography passport with canonical country counts and archived bird-era unlocks, not a generic account dashboard.

## Account sync journey

Signed-in verified owner opens Account. Show local account queue, offline state and last successful cloud refresh. Nothing uploads on initial sign-in. Primary action: Review cloud sync. Expand one inline region, never open another overlay. Preview eligible device quizzes with unchecked per-record controls, mode/date/questions/practice label; unsupported history stays local with a reason/count. Existing records assigned to another account cannot be selected. Historical discovery aggregates are not native events and are not offered for adoption.

Explicit unchecked consent: “Sync new quizzes and country discoveries for this account.” Explain that device history is shared on this browser, the user must select only their own quizzes, and selected existing quizzes will be copied while originals stay. Confirm action “Enable sync and add selected quizzes”. This grants future-progress permission, unlike the old interest preference. Cancel leaves everything untouched. Permission can be revoked with “Pause uploads”; retain local/history/pending operations. Read-only cloud refresh remains available while paused. Primary action switches to “Sync now” when permitted. Status distinctions: unavailable/auth verification, loading, offline, paused, pending/backoff, conflict/needs attention, syncing, up-to-date. Never announce “synced” when pending/blocked remains. No raw provider messages, no account IDs/tokens in UI or analytics. Account switch/sign-out immediately hides all previous state, closes previews and discards late completions.

Three non-modal, dismissible optional-account prompts: after first completed quiz, after ten discovered countries, and guest Passport entry. Prompt links open the existing account dialog; it never blocks play or auto-selects history. Local prompt-dismissal preference only; no automatic email/account creation.

## Passport

Existing Account dialog Passport view: two explicit sources, Device and Account. Device remains usable offline without auth. Account displays verified owner's cache only, last refresh time, separate source/unknown-legacy labels, and never merges other guest totals by implication. Mastery/personal best from canonical non-practice native quizzes; legacy summaries may show known totals but missing question detail is “Unknown”, not fabricated accuracy. Countries deduplicated by canonical ID. Achievements have 14 explicitly named non-bird definitions; keep historical bird unlocks separately archived, not relabelled. Stamps and daily challenges show “Arrives with Expeditions” / “Arrives with daily challenges” until later sprint contracts exist. No fake progress or timestamps. Account selection hidden while auth verifies; device remains accessible.

## Data controls

Account-only export is explicit, private, verified-owner JSON, separate from device backup; explain included native and imported history and excluded auth credentials. No download on mount. Deletion stays unavailable until owner decides whether it removes learning history only or the shared login too and the required scoped migration is deployed. Final implementation must display exact Angular + Next.js impact, typed confirmation and fresh auth; no default checked confirmation, no remote writes on render. Errors retain local data. Cancelling never invokes a destructive endpoint. Device-local deletion/clearing is a separate choice, not implied by cloud deletion.

## Components and states

`AccountProgress` replaces `SyncStatus` inside verified, owner-keyed AccountPanel; lazy-load controller only while needed. Props ownerId and actual verified AccountClient. Controller: `openBrowserAccountProgress(ownerId, client)` → `status()`, `preview()`, `grant({sessionIds,confirmFutureProgress:true})`, `pause()`, `syncNow()`, `refresh()`, `exportData()`, `close()`. Main agent supplies implementation/types; coordinate before guessing. No UI mutates Three.js or storage directly. Retry and cancel are secondary buttons, destruction uses existing danger variant. Long history scrolls internally; no nested cards or full-width globe obstruction. Native checkboxes, labels, fieldsets and details; one main action per state. Every interactive control covers loading/disabled/error/empty/offline; busy actions single-flight and preserve selection on retryable failures. No uploads triggered by selecting a checkbox.

Account Passport uses the controller's validated cached snapshot/read model; engineering agent may implement pure read model and 14-achievement engine alongside presentation, coordinating persistence hooks with main agent. Achievement awards must derive from canonical records, be idempotent and preserved locally before acknowledgement; no false cloud award claims.

## Accessibility/responsive

Reuse DESIGN.md ratios: primary on background 18.86:1, muted 9.67:1, inverse on action 6.30:1. 44px targets, visible existing focus rings. Forms cap 440px; dialog internally scrolls; mobile content stacks and does not widen the viewport. Tab reaches each field/action, Space changes only focused checkbox, Enter activates chosen action; Escape dismisses dialog via existing Radix and restores trigger focus. Focus the review heading when opened and confirmation/error message only on explicit submission, not background updates. Announce coarse sync states in one polite status region; errors use alert. Native progress bars only for real measured work. No extra motion; reduced-motion retains static state changes.

## Pre-flight and build handoff

Design pre-flight: no off-token values, no new accent/fonts/icons, no nested-card/glass/three-card layout, no buzzwords/fake totals. Existing modal, ruled settings list and metric strip provide distinct hierarchy. Signature remains the existing coordinate header; do not add decorative locators to every setting. All states and keyboard flow covered, source labels keep cognitive load small, no more than four form inputs per step before progressive disclosure. Scores: identity 3, hierarchy 3, consistency 4, accessibility 3, states 4, copy 3, restraint 4, motion 4 (28/32). Revision: replaced blanket “sync all history” with unchecked individual quiz selection to avoid shared-device ownership ambiguity. Deletion spec is explicitly gated pending product choice, not silently implemented.

Target: nextjs-senior-engineer. Implement exactly this spec. Theme the existing Radix/shadcn structure with locked tokens; do not redesign or reimplement its primitives. Read installed Next.js docs and React skill. Own React UI, pure Passport/achievement model and UI tests; main agent owns browser sync service, auth/gameplay attribution and server/SQL policy. No commit/push, live Supabase mutations, `.env` reads/edits, or unrelated duplicate ` 2` files. Acceptance: explicit consent, source-correct Passport, all safe status/edge cases, UI tests including auth-switch stale results, deterministic 14 achievements, no hidden background adoption and no Sprint 7 functionality.

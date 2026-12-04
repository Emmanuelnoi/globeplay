# Learning entry implementation and acceptance

Date: 2026-10-26. Scope: first local implementation of GP-01/02 and GP-04–07
from the [remediation plan](../planning/FINDINGS_REMEDIATION_PLAN.md).

Source: local uncommitted working tree based on `250be50`, branch
`feat/build-your-journey`. Existing compact-workbench/security changes were
preserved. This record does not claim the branch or a public site was deployed.

## Implemented

- Current status/evidence index linked from README, including the later deletion
  gate installation and profile-remediation evidence rather than stale claims.
- Reproducible frozen-lockfile setup guidance and default-off ranked flags in the
  environment example. Generated `.next-*` backups remain on disk but are excluded
  from Git, formatting, lint, and type-check inputs.
- Explore offers a sourced catalog suggestion: Capital Relay, its objective and
  approximate 12-minute duration, with preview and quiz alternatives. Known device
  discoveries or loaded quiz history switch the prompt to Your next step.
- Your learning is guest-accessible primary navigation. It shows canonical device
  totals, quiz continuation, compatible unfinished guest journeys, history review,
  and Full Passport. It does not merge account totals or adopt history.
- A device journey shortcut is suppressed while an account is signed in or still
  being verified, because the existing journey runner uses account-owned progress.
- Typed learning destinations preserve comparison/travel preferences and clear
  incompatible task parameters. Unsaved expedition checkpoints block new entries.
- Navigation uses the existing competitive capability API for Rankings. An explicit
  ranking deep link remains reachable; unavailable filters/refresh are hidden and
  practice remains available. No hosted feature flag was enabled.
- Requested mode controls SSR and hydration without mutating the global store on
  the server. Existing comparison/history listeners still restore offline URLs.
- Quiz history is addressable with `quizView=review`; closing history clears that
  parameter. Quiz time and feedback advancement pause behind account/learning
  dialogs and history rather than running behind an obscured task.
- Next goals carry a read-model action so exploration milestones open Explore
  and quiz milestones open Quiz. No persisted schema migration was needed.
- Rankings period choices reflow into two columns below 361 CSS pixels, including
  the existing 200%-layout check. Tests activate their visible labels rather than
  trying to click a visually hidden native radio input.

## Verification

First full local test run: 129 files / 829 tests passed with one worker and a
20-second test timeout. First production build passed, generated all 25 routes
and the offline worker. Formatting and lint passed. Seven focused Chromium
browser checks passed: guest learning/dialog focus, suggested journey and quiz
handoff with one persistent canvas, review/deployment-unavailable states,
JavaScript-disabled SSR, mode/history, automated accessibility, and 320px navigation.

Mobile screenshots were visually inspected at 390×844: suggested activity controls
wrap without horizontal page overflow; Your learning has legible metrics, one
next action, and secondary Passport. Screenshots are responsive desktop-browser
evidence, not physical-phone acceptance. The initial suggestion screenshot caught
the globe's loading state; tests separately verify a persistent mounted canvas.

Follow-up unit checks passed: 29 tests across four files for the obscured task and
learning summary, then nine tests across two files for goal/action consistency.
The expanded browser run passed 21 cases across desktop Chromium, mobile Chromium
and WebKit. Its three zoom cases exposed an obsolete unavailable-rankings fixture
and hidden-input activation, then a narrow four-column period layout. Their
correction passed a three-engine focused rerun. The dock also has an explicit
minimum-width reset so table content scrolls inside the viewport rather than
expanding the entire card. The 195px screenshot was visually checked: period
choices and the collapse action fit, with selected/focused Weekly visible.

Rankings API fixtures block service workers to avoid WebKit routing around the
mocked network interface. Dedicated offline/recovery suites own worker behavior;
this setting is not an application change or new service-worker acceptance.

A later rebuild hit Turbopack's persisted-cache error (`invalid digit found in
string`). The generated `.next` was preserved as
`.next-learning-cache-backup-20261026-01`, with source and stored learning data
untouched. Final validation uses a fresh generated cache. Evidence is generated
under ignored `test-results/`; no
screenshots of private account data are required.

Final clean production build: `I8ZGpHzRbPnJk17UV9g3S`; TypeScript passed, all 25
routes generated, and the offline worker included 343 build files / four map
assets. Five catalog packs passed structural release validation. Formatting,
lint, and whitespace checks passed. The complete rankings file then passed all
12 checks across Chromium, mobile Chromium and WebKit, including enabled/disabled
services, cached offline rows, retry, navigation, non-WebGL, and 200% layout.
Together with the 21 learning/navigation checks, this provides 33 distinct focused
browser cases. The full release browser matrix was not rerun.

## Remaining work

- GP-03: conduct real learner sessions, validate the audience, objective/duration,
  first-task completion, and progress discovery; no participants were contacted.
- GP-04/05: unify Daily/account-owned continuation, improve format-specific next
  goals, and validate returning-user prioritization. This first summary is explicitly
  device-based; detailed source-separated Passport remains available.
- GP-06/07: broaden shared capabilities/navigation intents to remaining existing
  entry points; verify enabled-service combinations and cross-device cold-offline
  behavior. This change is not a complete capability-system rewrite.
- GP-08 onward: persistent delayed review, editorial review/provenance, public
  learning pages/PWA assets, CI artifact optimization, monitoring and release gates.
- Physical iOS/Android, screen readers, hosted auth/deletion/ranked acceptance,
  privacy/legal review, data restore and service-worker/canary/rollback rehearsal
  remain open. No commit, push, migration, deployment, or account deletion was done.

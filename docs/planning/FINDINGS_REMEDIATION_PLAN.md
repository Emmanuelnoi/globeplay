# GlobePlay findings remediation plan

Prepared: 2026-10-26. Status: proposed implementation backlog.

Implementation started 2026-10-26. Track the first batch in
[learning entry acceptance](../testing/LEARNING_ENTRY.md) and the
[current status index](../STATUS.md). GP-01/02 have an initial implementation;
GP-03 has measurement preparation only; GP-04–07 have a bounded first local
implementation. Remaining criteria and all human/hosted release gates stay open.

First-batch verification: production build/TypeScript, formatting, lint, catalog
validation, 829 unit/component tests with focused follow-up regressions, and 33
focused browser cases across Chromium/mobile Chromium/WebKit passed. See the
implementation record for build, scope, and the tests repeated after refinements.

Second batch implemented locally 2026-10-27: GP-08 device review/receipts and
backup recovery, GP-09 explicit editorial records and release gates, and GP-10
indicator evidence with honest unknowns. See [second-batch acceptance](../testing/LEARNING_QUALITY.md).
Human approval, new source verification, a fully sourced data refresh and account/
cloud review are not marked complete by these engineering changes.

This plan addresses the repository/documentation review and the earlier
[product review](../product-review/2026-10-23.md). Writing this plan does not
implement its tickets or establish release acceptance. Existing uncommitted
compact-workbench and security work must be preserved and reviewed separately.

## Outcome and scope

Deliver a clear, repeatable learning journey:

**Choose an activity → learn and answer → understand feedback → review later →
see progress and choose the next activity.**

Working audience: independent geography learners and enthusiasts. Validate this
with participants; a school-first or competition-first direction requires a
separate scope decision. Preserve the Nocturne identity, persistent globe,
non-WebGL alternatives, offline learning, explicit sync consent, source-separated
progress, and distinction between practice and accepted ranked results.

No framework rewrite, new game mode, teacher dashboard, social system, generic AI
tutor, or CMS is required for this plan. Revisit expansion after learner evidence.

## Execution and tracking

- Use the ticket IDs below in focused pull requests and acceptance records.
- Suggested owners are roles to assign, not people already committed to work.
- Size: S = focused change; M = several connected components; L = cross-feature,
  data-model, or operational work. These are relative estimates, not deadlines.
- Each ticket must record implementation, deployment, and verification separately.
  Use `planned`, `in progress`, `awaiting human/operator check`, or `accepted`.
- Attach the commit/build, environment, date, test result, and evidence location.
  Historical passes do not certify the current release candidate.
- Read the relevant installed Next.js guides before implementation. Update the
  design specification for navigation/flow changes while preserving its identity.
- Implement reversible local work within its scope. Hosted migrations, production
  activation, contact with participants, and destructive account tests require
  their applicable operator decisions; this plan is not authorization for them.

## Phase 1 — Establish a trustworthy baseline

### GP-01 — Publish one current status and evidence index

Owner: engineering + product. Size: S. Dependencies: none.

- Add `docs/STATUS.md`, linked from README, with feature, implementation state,
  deployed environment, verification scope/date, remaining gate, and owner.
- Link to existing acceptance records instead of duplicating their narratives.
- Reconcile chronological contradictions. For example, the later Sprint 6 update
  records installation of the deletion gate; live destructive acceptance remains
  deferred. Do not rerun a migration because an earlier paragraph says pending.
- Separate current Next.js guidance from archived Angular reference material.
- Maintain a finding-to-ticket checklist using the coverage table below.

Acceptance: a contributor can identify what works locally, what is deployed, and
what still needs validation without reconstructing sprint history. No unresolved
contradiction is silently treated as proof of deployment or acceptance.

### GP-02 — Make local verification reproducible

Owner: engineering. Size: M. Dependencies: GP-01.

- Capture the current source/lockfile state and review existing uncommitted work.
- Document Node 22, pnpm 10, frozen-lockfile installation, environment setup, and
  an active checkout location that avoids cloud offloading of dependencies/caches.
- Resolve the unfinished typecheck from this review; distinguish a source error
  from an environment stall before changing application code.
- Keep generated caches, backup builds, conflict copies, and test artifacts out of
  lint/format/review inputs. Preserve useful backups before any approved cleanup.
- Run formatting, types, lint, unit tests, release content validation, build, and
  the appropriate browser checks on a known source revision.

Acceptance: a clean setup follows documented commands successfully; failures are
explained and resolved, and generated files do not contaminate the source diff.
Record the baseline rather than promising a pass from historical test counts.

### GP-03 — Prepare learner research and success measures

Owner: product/research + human facilitator. Size: M. Dependencies: GP-01;
baseline sessions can use the current stable build.

- Use the existing learner-session materials. Arrange 5–8 participants, including
  at least two physical-phone users and one keyboard user, through a human.
- Before changing onboarding, record a small baseline of first action, activity
  completion, progress discovery, feedback comprehension, and ability to explain
  what was learned. Test the revised flow with fresh participants where feasible.
- Define first completed learning loop, return to review, delayed recall, and
  operational failure measures; specify denominators and observation windows.
- Agree success criteria before inspecting results. Use the existing rule that
  repeated misunderstanding of a question triggers editorial investigation.
- Keep anonymized observations separate from interpretations; do not infer that
  animation improves learning from a small observational session.

Acceptance: actual session records replace blank templates; findings lead to
prioritized fixes and a documented audience/first-task decision. Scheduling and
materials alone do not complete this ticket.

## Phase 2 — Connect the existing learning experience

### GP-04 — Give new and returning learners a clear next action

Owner: product/design + frontend. Size: M. Dependencies: GP-01, GP-02;
incorporate GP-03 evidence as it arrives.

- Add an inline suggested short journey with a learning objective and honest
  duration, plus quick quiz and free-exploration alternatives.
- Show Resume when a valid activity exists; show Review when review is available.
  Avoid mandatory onboarding and do not require an account.
- Define precedence for multiple resumable activities and explain stale or
  incompatible checkpoints with a useful recovery action.
- Keep the task title, primary action, and persistent footer usable at narrow
  widths, short landscape heights, large text, and with recovery messages.

Acceptance: a new learner starts and finishes an activity without coaching;
returning learners reach the correct saved activity without losing a checkpoint.
Validate the claimed duration in sessions before making it a product promise.

### GP-05 — Expose Your learning outside account management

Owner: product/design + frontend/storage. Size: M. Dependencies: GP-04.

- Provide a visible guest-accessible learning entry with Resume, Review, a small
  progress summary, and a next goal that launches the relevant task.
- Reuse canonical progress read models; retain detailed Passport/history views
  behind disclosures and keep account sign-in secondary to demonstrated value.
- Distinguish device, verified-account, imported, practice, and ranked records.
  Define identity/deduplication rules before presenting combined summaries.
- Handle empty, loading, stale, failed-storage, offline, and account-switch states.

Acceptance: participants find their progress without opening sign-in and can act
on the next goal. A/B account switching never exposes the previous owner's data;
practice and imported history do not inflate mastery or ranked results.

### GP-06 — Make navigation follow capabilities

Owner: frontend + backend. Size: M. Dependencies: GP-02; coordinate with GP-05.

- Extend the existing competitive capability contract rather than adding a second
  flag system. Model local learning, auth, sync, ranked play, and account controls.
- Use consistent availability decisions in navigation, entry cards, shortcuts,
  controls, and empty states; choose a useful destination when rankings are off.
- Distinguish unavailable configuration, offline, loading, empty results, and
  service failure. Preserve server-side authorization regardless of UI state.

Acceptance: each capability combination has a meaningful screen/action; disabled
services do not show misleading active filters or invite unusable flows. Backend
flags remain disabled until their hosted acceptance passes.

### GP-07 — Correct first paint and centralize task navigation

Owner: frontend. Size: M. Dependencies: GP-02; used by GP-04–06.

- Initialize the first server/client mode consistently from validated URL state,
  using an approach compatible with the installed Next.js/Zustand versions.
- Introduce typed intents for opening countries, starting/resuming activities,
  opening progress, and reviewing mistakes. Consolidate ad hoc handoffs as touched.
- Apply save, owner, consent, and unsaved-work guards to every entry path.

Acceptance: direct links render the requested mode without an Explore flash;
back/forward, refresh, invalid URLs, and interrupted saves work correctly. One
globe canvas/context survives mode changes; state does not leak across requests.

## Phase 3 — Improve learning quality and content trust

### GP-08 — Persist review across sessions

Owner: learning/product + storage/frontend. Size: L. Dependencies: GP-05, GP-07.

- Define stable country/concept/skill identifiers and versioned review records.
- Derive an initial queue from committed eligible mistakes with idempotent writes;
  schedule a simple later review and record subsequent recall separately.
- Define eligibility for guest/native/imported sessions, hints, retries, duplicate
  completion, content changes, and account ownership before implementation.
- Deliver explanations and a useful related fact/comparison, then surface due
  review through Your learning. Avoid punitive overdue/streak messaging.
- Specify schema upgrade, backup/export/restore compatibility, and failure recovery.
  Start device-local; cloud review sync requires its own explicit contract.

Acceptance: a mistake remains available after reload/offline use, appears in later
review, and a delayed correct recall changes the review state. Practice does not
inflate normal scores. Retries/restore do not create duplicate queue entries, and
failed writes never falsely report saved progress or block ordinary local play.

### GP-09 — Make editorial review explicit

Owner: content reviewer + engineering. Size: M. Dependencies: GP-02.

- Change authoring defaults to draft. Require an explicit review record tied to
  content revision, reviewer role, date, and source verification.
- Revalidate the existing five launch packs rather than assigning fresh review
  dates automatically. Check answer ambiguity, accessibility, source support,
  geopolitical wording, and learning objectives.
- Enforce release eligibility through the existing validator/repository boundary;
  include `pnpm expeditions:validate --release --catalog` in the relevant CI lane.
- Document a correction/reporting route, review owner, refresh cadence, and the
  effect of revisions on saved runs and review items. Keep authoring Git-based.

Acceptance: a new pack cannot ship merely by calling the helper; draft or stale
review records fail release eligibility. Every shipped pack has traceable review
evidence. Structural validation is never presented as independent fact checking.

### GP-10 — Add indicator-level provenance

Owner: data/content + frontend. Size: L. Dependencies: GP-09 conventions.

- Represent indicators with value, unit, reference year, source, and quality;
  preserve unavailable values and label estimates. Do not invent missing metadata.
- Migrate packaged data and adapt sorting/comparison/quiz consumers safely.
- Show concise year/source information beside facts and fuller detail on demand.
- Define one countries/territories catalog policy and derive displayed totals;
  document data licensing, attribution, refresh ownership, and freshness rules.

Acceptance: learners can trace each displayed indicator to its provenance or an
explicit unknown. Comparison units remain coherent; missing data never becomes
zero; older progress and content versions remain interpretable.

## Phase 4 — Complete production acceptance

### GP-11 — Verify real devices, accessibility, and performance

Owner: QA/accessibility + human device testers. Size: L.
Dependencies: a stable Phase 2 release candidate; repeat affected checks after
Phase 3 changes if they are included in the release.

- Execute the existing phone checklist on actual iOS Safari and Android Chrome,
  including keyboard opening, touch, rotation, safe areas, and interrupted runs.
- Complete keyboard-only, VoiceOver/NVDA, 200% zoom/reflow, forced-colors,
  contrast, reduced-motion, and non-WebGL task paths.
- Run focused browser checks per change and the complete release matrix on the
  candidate. Record configured skips and why they are acceptable.
- Agree and record startup/load, responsiveness, memory/GPU, idle-render, and
  repeated-navigation budgets against the existing device-tier baseline.
- Approve visual baselines for core states; add stable automated screenshot checks
  for selected workbench states, controlling animation and dynamic content.
- Refactor superseded CSS overrides, shared primitives, and controller/view
  boundaries incrementally when touched, protected by visual/behavior checks.

Acceptance: evidence identifies physical devices, OS/browser, build, method, and
results. Fix blocked tasks, data loss, and release-blocking accessibility or
performance issues before launch. Emulation alone cannot complete device gates.

### GP-12 — Close hosted auth, privacy, and ranked-service gates

Owner: backend/security + operator. Size: L. Dependencies: GP-01 status reconciliation.

- Confirm installed schema/policies through read-only preflight and latest evidence.
  Verify real signup, owner access, and cross-account read/write denial with
  controlled synthetic accounts, including profile inserts and updates.
- Complete email confirmation/recovery and Google handoff on intended origins,
  or deliberately keep Google unavailable. Exercise expired links and account
  switching; verify Angular browser compatibility if the bridge remains supported.
- Test account export separately from device backup. Verify deletion cancellation,
  wrong-password rejection, owner rechecks, and the approved shared-app scope.
  Use an explicitly authorized disposable account for destructive acceptance.
- Validate ranked deployment proposals, permissions, server timing, revision,
  idempotency, concurrency, abuse/load limits, and kill switches before enabling.
- Review dependency/secrets checks and security headers/CSP. Finalize privacy,
  terms, accessibility claims, retention, contact, and data-control disclosures
  through the appropriate human review; remove stale implementation notices.

Acceptance: each enabled service has hosted evidence and an assigned operator.
Unverified optional services remain off and GP-06 presents an honest fallback.
Disabled deletion has a documented support path and release decision. No real
user history is used as a destructive fixture or silently cleaned up.

### GP-13 — Establish useful production monitoring

Owner: engineering/operations + privacy reviewer. Size: M.
Dependencies: GP-03 metric definitions; complete before GP-14 rollout.

- Define minimal events for first activity, completion, feedback/review, and return
  that answer specific product questions; prefer study/local evidence where enough.
- Integrate privacy-appropriate operational reporting for auth, storage/migration,
  sync, API, and globe failures. Separate product analytics from operational needs;
  preserve the explicit consent contract and allowlisted payloads.
- Define dashboards, alert thresholds, response owners, and feature-disable steps.
  Do not send answers, credentials, identities, or arbitrary exception payloads.

Acceptance: a synthetic failure reaches the intended operator, opt-out blocks
consent-required transmission, and a provider outage never interrupts learning.
Track loop completion, return, and delayed recall separately from raw activity.

### GP-14 — Rehearse migration, restore, and rollout

Owner: engineering/operations + product. Size: L. Dependencies: GP-11–13.

- Inventory Angular features, URLs, accounts, saved records, caches, and offline
  behavior. Decide preserve/replace/retire, including Bird Migration; communicate
  meaningful changes and preserve attribution for retained assets.
- Verify a backup restore in an isolated environment, with counts and ownership
  checks; define recovery objectives and who operates the procedure.
- Rehearse old Angular/prior Next service-worker upgrades, cached-client/schema
  compatibility, interrupted upgrades, and rollback with existing progress.
- Use previews/internal canary before public cutover; define observation window,
  acceptable failure thresholds, rollback triggers, and a named operator in advance.
- Exercise disabling cloud writes/ranked services and restoring the prior app
  without corrupting local/cloud history. Document handling of newer local schemas.

Acceptance: upgrade and rollback are rehearsed against the candidate with evidence;
an isolated restore succeeds; the compatibility/retirement decision is explicit.
Public rollout requires the applicable product, accessibility, security/privacy,
and operations sign-offs, rather than relying on a passing build alone.

## Phase 5 — Improve discovery and delivery efficiency

### GP-15 — Add useful public entry pages and install assets

Owner: content/design + frontend. Size: M.
Dependencies: GP-09/10 for sourced content; GP-07 for workspace handoff.

- Add a small set of server-rendered expedition/lesson pages with useful content,
  source information, unique metadata, and a direct launch into the workspace.
- Update sitemap/canonical/social metadata and keep auth/private/internal state
  outside indexing. Avoid mass-generating thin country pages.
- Supply appropriate 192px/512px, maskable, and Apple touch assets; align manifest
  shortcuts with actual capabilities and document supported install behavior.

Acceptance: public pages are useful without executing the globe, their metadata
and sitemap agree, and launch links open the intended activity. Verify installation,
icons, launch, and warm offline use on supported target platforms.

### GP-16 — Reduce repeated CI work without weakening acceptance

Owner: engineering. Size: M. Dependencies: GP-02 baseline; can run alongside Phase 2.

- Measure current duration/cost, then evaluate a reusable production artifact for
  browser shards with matching commit, runtime, public configuration, and worker.
- Use safe docs-only detection and focused PR checks while retaining critical
  storage/offline/accessibility coverage and required branch protection checks.
- Retain the full scheduled/release matrix; verify it ran on the release candidate.
- Preserve failure evidence and deployment gating on quality/browser outcomes.
  Document environment/feature flags, including ranked flags missing from the
  current example, and rollback/fallback steps consistent with protections.

Acceptance: before/after measurements show reduced duplication; every shard tests
the intended build, and neither skipped checks nor stale artifacts allow a bad
release through. Forks retain appropriate secret isolation.

## Delivery sequence and release boundaries

1. **Baseline:** GP-01–03. Start recruiting early; do not block independent local
   engineering while human scheduling proceeds.
2. **First product improvement:** GP-07, then GP-04–06 together. Run learner
   sessions against the stable revised flow and fix observed blockers.
3. **Learning quality:** GP-09, GP-08, GP-10. These can ship incrementally with
   versioned data changes; they need not hold a smaller safe UX release.
4. **Production readiness:** GP-11–14. Start hosted/device arrangements early;
   final acceptance must match the selected release scope and build.
5. **Discovery/efficiency:** GP-16 can proceed after baseline; GP-15 follows content
   and navigation contracts. These are secondary to learning and release integrity.

Each PR should contain one reviewable behavior/data boundary and its relevant
tests. Use the repository's required format/type/lint/unit/build/browser checks.
Choose focused tests for changes; run the complete release checks once the
candidate stabilizes, repeating affected areas when later changes invalidate them.
Do not add tests that only mirror trivial implementation details.

## Coverage of all review findings

| Finding | Tickets |
| --- | --- |
| Audience uncertainty, zero learner sessions, unclear success measures | GP-03 |
| First action, returning learner continuity, repeatable learning loop | GP-04, GP-07, GP-08 |
| Hidden Passport, non-actionable progress, ownership/deduplication | GP-05 |
| Unavailable Rankings and inconsistent capability presentation | GP-06 |
| Persistent review, delayed recall, careful mastery terminology | GP-08, GP-13 |
| Automatic reviewed status, editorial governance, corrections | GP-09 |
| Fact provenance, freshness, units, catalog totals, attribution | GP-10 |
| Deep-link first paint and scattered navigation handoffs | GP-07 |
| Physical phones, assistive technology, visual and performance evidence | GP-11 |
| Growing styles/workbenches and shared component boundaries | GP-11 |
| Profile follow-up, recovery/Google, export/deletion, ranked protection | GP-12 |
| Draft legal/trust pages and supported data-control behavior | GP-12 |
| Disabled observability, missing learning funnel and operational alerts | GP-03, GP-13 |
| Angular feature/history migration, service workers, restore/canary/rollback | GP-14 |
| Minimal sitemap, public learning entry pages, incomplete PWA assets | GP-15 |
| Repeated CI builds, local cache/offloading friction, setup/flag documentation | GP-02, GP-16 |
| Conflicting/stale docs and fragmented release evidence | GP-01 |

## Decisions and external inputs needed during execution

- Product owner: confirm audience after research, choose first suggested activity,
  agree progress/navigation placement, and set release scope/success criteria.
- Human facilitator/participants: conduct research and return anonymized evidence.
- Device/accessibility testers: supply physical-device and assistive-technology
  results with reproducible build details.
- Content reviewer: verify facts, review records, licensing, and refresh ownership.
- Operator/security/privacy reviewers: verify target environments, choose optional
  service activation, complete scoped hosted acceptance, and approve rollout.

These inputs do not prevent starting GP-01/02 or preparing local designs and
implementation. Leave dependent acceptance pending until real evidence arrives;
elapsed time, mocks, and a prepared checklist are not substitutes.

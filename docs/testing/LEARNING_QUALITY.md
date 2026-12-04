# Second batch: learning quality

Implemented locally 2026-10-27 against the existing uncommitted working tree.
Scope: GP-08 review foundation, GP-09 editorial enforcement and GP-10 indicator
evidence foundation. No hosted migration, production deployment or new source
verification is implied. Preserve the first-batch [learning entry record](LEARNING_ENTRY.md).

## Behavior and data contract

- Completed native, non-practice, unclaimed device quizzes atomically write
  version-1 review seeds with their canonical session. Existing valid native
  journals can backfill seeds; imports without that evidence do not seed review.
- Concepts use country, quiz skill, concept/fact and direction, independent of
  randomized question IDs. Newest eligible mistakes supersede older sources for
  the same concept. No old question is regraded against a newer dataset.
- First review is after 24 hours. Correct recall multiplies its interval by three
  up to 30 days; incorrect recall returns after a day. This is an initial simple
  schedule, not a validated claim about learning efficacy.
- Review attempts are immutable metadata receipts in a serial IndexedDB
  transaction. Exact retries do not duplicate attempts; optimistic revisions
  reject stale tabs. Claim/origin markers are rechecked in the answer transaction.
- Review has no timer, score, outbox operation, sync permission or ranking write.
  Practice never increments normal game statistics. UI feedback waits for a
  successful save; failures keep the exact request/answer available for retry.
- Your learning surfaces due concepts and later recall separately. A pending
  quiz takes precedence; due review cannot replace an active quiz. The existing
  Quiz Arcade frame, persistent controls, native answers and non-WebGL path remain.
- Backup format/database version stay at 1, with explicitly versioned metadata
  kinds. Exports include review seeds/attempts; restore validates identities,
  checks conflicts/receipt chains and fingerprints them with the preview. A
  competing history or stale preview aborts the entire restore. Unknown future
  review formats are retained and rejected, rather than silently overwritten.
- These are device safeguards, not signed proof of ownership/mastery. Private
  backups can be edited. Account/cloud review synchronization is not implemented.

Editorial records and indicator semantics are documented in
[content governance](../CONTENT_GOVERNANCE.md). New packs default to draft;
explicit version-bound fingerprints and evidence records are checked by CI and
the version-2 runtime repository. Existing agent evidence is carried forward
honestly; human approval remains open. Indicator disclosures expose unknown
reference years/original sources rather than inventing them from snapshot dates.

## Verification record

The full serialized suite passed **840 tests across 134 files**. An initial run
found two outdated fact-card assertions counting disclosure metadata as primary
facts; the updated primary-fact assertions passed in both a focused rerun and
the complete suite. Focused tests cover scheduling, idempotency, failed writes,
ownership, restoration, unsupported formats, explicit editorial records and
unknown indicator evidence. After final focus/layout refinements, 19 affected
unit/component tests passed again.

Production build `kjd60MfbzV3bUeeLJjrLH` passed, including TypeScript, all 25 routes
and an offline worker with 346 build files/four map assets. Formatting, ESLint and
whitespace checks passed. All five packs passed the release validator, including
revision fingerprints and evidence-file checks. The read-only candidate-digest
command also ran successfully; computing those values did not confer approval.

Fifteen first-batch learning/navigation browser regression cases passed across
Chromium, mobile Chromium and WebKit. The final country/review interaction set
passed all 12 cases across those engines: country search/facts with one canvas,
320px reachability, delayed recall across reload/offline use, and source/year
disclosure. A mobile axe finding in the scrollable feedback pane was fixed with
a named keyboard-focusable region. The six new learning-quality cases passed
again after suppressing account prompts during review and keeping opened source
evidence in view. Thus 27 distinct focused browser cases have passing evidence;
this is not a complete release matrix or physical-device pass.

Mobile Chromium review feedback and WebKit source disclosures were visually
inspected. The review keeps the globe and persistent actions visible; long source
details remain scrollable inside the fact pane. Screenshots under ignored
`test-results/` are browser-emulation evidence. Browser fixtures are synthetic
device records on localhost; no real user account or hosted data was used.

## Remaining acceptance

Run learner sessions and validate scheduling/feedback comprehension and delayed
recall. Human source, geopolitical/accessibility and licensing reviews are still
required. Supply a genuinely sourced indicator refresh before changing unknowns
to verified. Cloud/account review, expedition/Daily mistake review, human/device
release gates and the remaining GP-11–16 work stay open. The full release browser
matrix and a complete backup restore on older application versions are separate
acceptance work; use a compatible current build for review-enabled backups.

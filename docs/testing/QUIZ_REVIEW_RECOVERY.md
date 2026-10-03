# Sprint 5 / Phase 3 — Review and recovery

- Results expose explanations, missed concepts, replay and missed-only practice.
  Practice is retained for review but excluded from normal game totals/bests.
- Country answers focus/highlight the existing globe; clocks never refocus it.
- Validated, revisioned IndexedDB metadata journals save semantic transitions and
  5-second clock checkpoints. Recovery freezes committed active time and requires
  Resume. Up to 5 seconds of unsaved active time may be lost after a crash.
- One transaction commits completion, canonical migrated statistics, stable outbox
  identity and journal. Retries cannot count a game twice; stale tabs cannot overwrite.
- Failed saves retain in-tab answers with Retry and conditional leave protection.
  Device history is private/local; no authenticated cloud delivery is configured.

Checks: unit rollback/concurrency/validation tests; quiz browser coverage includes
selection focus, reload, review, practice, offline recovery and denied storage.

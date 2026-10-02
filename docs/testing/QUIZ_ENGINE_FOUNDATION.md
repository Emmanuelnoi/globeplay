# Sprint 5 / Phase 1 — Quiz engine foundation

- Three phases: pure engine/generation/scoring; accessible setup/HUD/four answers;
  then results/review/practice, crash recovery and exactly-once offline persistence.
- Framework-neutral reducer uses injected clocks and question IDs. Duplicate or
  stale events cannot score twice. Deadline checks precede answers; stop is not
  completion. Feedback advances only with explicit Next, without an auto-dismiss.
- Visibility decision: hide pauses active question time; explicit Resume is
  required. Hidden time earns no elapsed-time penalty. This is learning practice,
  not a competitive/validated leaderboard timer. Wiring arrives in Phase 2.
- Angular score parity: easy/medium/hard base 100/200/400 and limits 60/45/30s;
  bonus is rounded remaining-time ratio × half base. Streak never multiplies score.
- Four modes × three difficulties × counts 5/10/15/20. Versioned session-local
  seeded RNG, canonical IDs, unique choices and explicit recent-history inputs;
  history is per mode, fresh-first and bounded to 50. No global random override.
- Golden seeded fixtures lock the new generator, **not** Angular seed parity:
  legacy seeding was disabled. Regional distractors and difficulty rules are
  retained; fact questions use packaged positive metrics, exclude ties and say
  “among these choices.” Unverified hard-coded coastlines/islands are not ported.
- Every question carries explanation/concept metadata for later review. Completed
  payloads fit the existing storage schema; this phase does not write sessions or
  replace the current UI. Runtime/journal/persistence integration is still pending.

Verification: `pnpm test:run`, `pnpm typecheck`, `pnpm lint`, `pnpm build`.

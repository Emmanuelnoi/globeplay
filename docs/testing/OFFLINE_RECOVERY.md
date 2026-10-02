# Sprint 4 / Phase 3 — Offline and recovery

- `pnpm build` generates `/sw.js` from the build ID and a finite manifest.
  It precaches an anonymous static workspace, hashed Next chunks/fonts, packaged flags, and four
  map assets. Dynamic/personalized HTML, API/auth requests, and RSC responses are
  never cached. Offline navigation keeps the original comparison URL.
- First use needs an online, successful download. Registration is production-only,
  deferred until page load/idle. File-count progress, failure feedback, and Retry
  are available in the dock tools; normal save feedback stays short.
  Warm offline reload supports the real globe, search, facts, and durable discoveries.
- New releases wait for **Update and reload**. Unsaved discoveries/preferences
  block approval; multiple open tabs block activation. Only app-owned versioned
  caches are cleaned on activation. No progress or legacy database is deleted.
- Dock tools export a read-only, type-tagged JSON backup (dates/undefined retained),
  including raw migrated/archive records and legacy stores, even with unknown schema
  versions. Only the two known preference keys are read; auth storage is excluded.
  Diagnostics contain counts/versions, not raw records. Keep backups private.
  User-approved restore validates size/encoding/version/record identity, previews
  additions/duplicates/conflicts, and commits supported progress plus eligible
  anonymous queue operations in one transaction. Existing records are never
  overwritten; a stale preview or quota failure aborts all progress additions.
  Preferences, migration journals, and legacy databases remain unchanged. Raw or
  unsupported archived records remain in the backup for manual recovery.
- Storage estimates above 80% produce a quiet warning. Persistent storage is requested
  only after a user click; a grant is not a backup guarantee. Explicit map cleanup
  keeps progress and the core shell; re-download restores offline map readiness.
- A versioned localStorage checkpoint can flag missing previously saved discoveries.
  It cannot prove eviction and cannot detect loss when all site storage is cleared.
  Health events contain only `pressure`, `missing-progress`, or `unavailable`;
  the existing observability adapter remains disabled by default.
- A `beforeunload` warning is attached only while local writes or preferences are
  unsaved, and removed after commit. It is not a guarantee against mobile process
  termination; saving remains immediate rather than waiting for a leave event.

Verification: `pnpm test:run`, `pnpm build`, `pnpm e2e`. Browser tests exercise
desktop/mobile warm offline reload, export download, map cleanup/re-download,
pressure/missing-data hints, and existing exploration/accessibility behavior.
A test-only proxy also serves two real worker releases to verify waiting updates,
multi-tab activation refusal, user-approved reload, and retained progress.
Worker unit tests cover failed install rollback, owned-cache cleanup, allowlisted
fetch handling, and multi-tab activation gating. Physical Safari/phone eviction and
the Angular-to-Next production worker cutover still require release-device testing;
see `SPRINT4_DEVICE_CHECKLIST.md`. Storage/restore tests also run in WebKit,
iPhone-sized WebKit, and Firefox, without claiming physical-device certification.

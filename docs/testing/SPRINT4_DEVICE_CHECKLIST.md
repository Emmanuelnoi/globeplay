# Sprint 4 device release checks

Automated storage/recovery coverage runs in Chromium, Android-sized Chromium,
WebKit, iPhone-sized WebKit, and Firefox. These are engine/emulation checks, not
physical phone certification. Playwright service-worker instrumentation is Chromium
only; the real offline/update suite stays on desktop/mobile Chromium.

Before production cutover, use actual Safari/iPhone and Android Chrome:

1. Download offline files, close/reopen the app in airplane mode, explore a country,
   reconnect, and verify progress and queue counts survive another reload.
2. Export, preview/restore on a fresh device profile, verify duplicates are skipped,
   and check dates and older quiz/achievement records against the original backup.
3. Test denied persistent storage, storage pressure, and quota failure. Confirm the
   warning, retry, backup, and map-only cleanup remain usable.
4. Keep two tabs open across a deployment; verify the update waits, refuses activation
   with another tab open, and cannot reload unsaved progress. Save/retry then update.
5. On a staging origin retaining the previous Angular worker and anonymized progress,
   upgrade to Next, confirm source counts/dates, migrate, reload offline, and test
   rollback. Never clear progress databases to make an update test pass.

Status: physical-device eviction and deployed Angular-worker cutover are pending.
Browser emulation and the existing two-release proxy test do not replace these checks.

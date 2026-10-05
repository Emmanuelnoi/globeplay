# Sprint 6 acceptance checkpoint

## Implemented

- Verified SSR/PKCE identity, safe callbacks, account/profile/recovery forms and focus restoration.
- Typed independent progress schema with preserved Angular import/optional bridge; actual two-user API isolation previously passed without removing historical data.
- Explicit unchecked upload consent and per-quiz adoption; immutable starting-owner/version markers, transactional completion/outbox persistence, pinned-token delivery, exact receipts and bounded/manual transient retry. No anonymous aggregate is fabricated as a native event.
- Device/account Passport sources, 14 idempotent geography achievements and durable acknowledged notices; old bird awards stay archived. Imported unknown detail never becomes native mastery evidence. Expedition stamps/daily history await their later sprint contracts.
- Private account history export, account-safe device recovery and default-disabled shared-account deletion. Cloud metadata failures stop uploads, not canonical device gameplay.

## Verification scope

Final local checks: **491 tests / 71 files passed**, formatting/lint/typecheck and production build passed. **41 targeted browser cases passed** across desktop/mobile Chromium, Safari/iPhone Safari and Firefox; ten local-progress cases also passed in the preceding run. Three account-focus/restore/quiz-recovery smoke cases passed again against the final production build. The initial restore assertions were updated to count the backup's actual achievement records, and history fixtures now await award derivation to avoid snapshot timing ambiguity. PostgreSQL bridge/Auth concurrency checks passed. A read-only hosted settings check confirmed email auth enabled and Google disabled; it exposed no credentials or account data.

Unit/component tests exercise consent, A/B switching, offline retention, stale responses, quota rollback, snapshot reconciliation, ownership recovery, achievements and deletion guards. Production browser checks cover anonymous account/Passport focus, local recovery/replay, quiz review/practice and cross-browser IndexedDB. Unit workers are bounded to avoid timer/GPU starvation. The disposable PostgreSQL concurrency runner verifies bridge/RPC/Auth cascade gate schedules in both orders; deletion attempts roll back and no live database is contacted.

Hosted API evidence covers the deployed core/catalog/bridge, not the newly prepared deletion migration or browser Google/recovery acceptance. Synthetic hosted fixtures remain preserved. Do not rerun the empty-account acceptance runner on populated users.

## Unresolved operator gates

1. Deletion scope was approved on 2026-10-03: **shared login and associated cloud data in Angular and Next.js**. Deployment remains pending: read-only FK/trigger/storage review, additive gate migration, private server configuration and an explicitly approved disposable-account destructive acceptance test. Deletion stays disabled until then; progress-only reset is deferred. See [data controls](./ACCOUNT_DATA_CONTROLS.md).
2. Configure/verify actual Google provider and email callback/recovery allowlisting; existing mocks do not prove provider configuration. Google was disabled in the inspected project configuration.
3. Complete an Angular browser smoke check if retaining the compatibility bridge; passing SQL/API tests do not prove that app's rendered behavior.

On 2026-10-03 the owner explicitly deferred live deletion review/deployment and authorized starting Sprint 7. Both Storage counts were zero; remaining preflight result sets have not been reviewed. Deletion stays disabled. Google/recovery and Angular browser acceptance remain open release gates; the local Sprint 6 implementation checkpoint is not a claim that these live gates passed.

Update 2026-10-04: owner supplied the remaining preflight results and applied the additive deletion gate through SQL Editor. Post-install verification was `true / true / false / false` (function, enabled BEFORE DELETE statement trigger, anon/authenticated execute). Listed app-data FK paths cascade; managed `auth.scim_users` retains rows with SET NULL; no depth-limit hits. Storage counts were both zero. Local secret/flag setup is operator-managed, not committed. Live cancellation, deletion-password rejection, disposable-account cascade and device-retention acceptance remain deferred until browser access is available. Sign-in rejection alone does not verify the deletion safeguards. No account was deleted by the agent.

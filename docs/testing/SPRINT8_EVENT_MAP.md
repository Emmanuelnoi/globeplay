# Sprint 8 — optional diagnostics boundary

No analytics provider is installed. Registration of an adapter does not enable
collection: `configureObservability()` resets consent, and a future opt-in flow
must explicitly call `setObservabilityConsent(true)`. Revocation stops forwarding
immediately. Sign-in, gameplay upload consent and result sharing are separate.

| Event | Allowlisted fields |
| --- | --- |
| `workspace_mode_changed` | Four primary modes |
| `account_prompt_opened` | Header or navigation-rail source |
| `local_storage_health` | Pressure, missing-progress or unavailable |
| `daily_journey` | Started/resumed/completed/shared; device/competitive; version 1 |
| `competitive_quiz` | Started/resumed/completed; quiz mode; scoring version 1 |
| `rankings_viewed` | Mode, period, coarse resolved state |

Strict schemas reject extra fields, including answers, country selections,
coordinates, camera trails, emails, raw owner IDs and tokens. No question-level
events or exact timing are collected. Incoming exception text/stack/arbitrary
context is not forwarded; only a generic failure and allowlisted boundary are.
Provider failures cannot interrupt gameplay. Unit tests cover opt-in, revocation,
adapter replacement, private-field rejection and exception sanitization.

Any future provider deployment still requires privacy/disclosure approval and a
real opt-in UI. This file is an event contract, not evidence of live collection.

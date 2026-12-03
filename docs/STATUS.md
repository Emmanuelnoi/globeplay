# GlobePlay current status

Latest product handoff (2026-12-02): [playtest World Missions](planning/RESUME_WORLD_MISSIONS.md).
The user found the expedition/prototype activities too similar to Quiz Arcade.
The first geography decision simulation, Disaster Response, is implemented locally and ready for user playtesting.

The release evidence below was indexed on 2026-10-27. This index separates
implementation from deployment and acceptance.

| Area | Implementation | Deployment/evidence | Remaining gate / owner |
| --- | --- | --- | --- |
| Globe, Explore, comparisons, offline progress | Implemented | [Local reliability](testing/LOCAL_PROGRESS_RELIABILITY.md), [offline recovery](testing/OFFLINE_RECOVERY.md) | Candidate browser/device/upgrade checks; engineering/QA |
| Quiz, recovery, history, missed-only practice | Implemented | [Recovery contracts](testing/QUIZ_REVIEW_RECOVERY.md) | Learner evidence and release checks; product/engineering |
| Delayed device review | Implemented for eligible native, unclaimed quiz mistakes; separate receipts and backup/restore | [Second-batch acceptance](testing/LEARNING_QUALITY.md) | Learner validation, account/cloud and expedition/Daily review remain follow-up; product/engineering |
| Editorial release gates and indicator evidence | Draft-by-default authoring, explicit revision records, CI/runtime gates, source/year disclosures | [Content governance](CONTENT_GOVERNANCE.md) | Fresh source/human checks and genuinely sourced dataset refresh; content/data owners |
| Expeditions and Daily learning | Implemented locally | [Sprint 7](testing/SPRINT7_ACCEPTANCE.md), [Sprint 8](testing/SPRINT8_ACCEPTANCE.md) | Explicit editorial review, physical devices; content/QA |
| World Missions | One local Disaster Response prototype in Journeys | [Playtest handoff](planning/RESUME_WORLD_MISSIONS.md) | User playtest and a decision on the next iteration; product |
| Earlier expedition prototypes | Find Me on Earth and Border Dash available locally | [Prototype scope and evidence](testing/EARTH_GAMES_PROTOTYPES.md) | Superseded as the proposed replacement by World Missions |
| Expedition answer-before-travel | Implemented locally: save the current answer, then reveal/travel, then feedback | [Travel sequencing](testing/EXPEDITION_ANSWER_BEFORE_TRAVEL.md) | Physical-device/learner checks remain part of release acceptance; QA/product |
| Learning entry improvements | First local implementation with regression evidence | [Design contract](../.ulpi/design/learning-entry.md), [implementation record](testing/LEARNING_ENTRY.md) | Learner sessions, remaining cross-source continuation, physical-device checks; engineering/product |
| Auth and cloud progress | Implemented, optional | [Account setup](testing/ACCOUNTS_PASSPORT.md), [hosted progress evidence](testing/CLOUD_PROGRESS.md) | Provider/recovery browser acceptance and Angular UI compatibility; operator |
| Shared-account deletion | Implemented, disabled by default | Later 2026-10-04 update in [Sprint 6](testing/SPRINT6_ACCEPTANCE.md) records gate installed | Private activation and authorized disposable-account acceptance remain deferred; operator |
| Private profiles | Remediation prepared and documented as applied | Owner-only policies covered by `src/lib/sync/profiles-rls.test.ts`; hosted checks are kept in private operator records | Real signup/cross-account writes; security/operator |
| Ranked services | Proposals prepared; default off | [Sprint 8 acceptance](testing/SPRINT8_ACCEPTANCE.md) | Reviewed hosted deployment, security/abuse acceptance; backend/operator |
| Research | Materials and proposed measures ready; no completed sessions recorded | [Learner sessions](learner-sessions/README.md), [measures](learner-sessions/MEASURES.md) | Human recruitment/facilitation and anonymized findings; product |
| Public rollout | Not signed off by this index | [Release acceptance](testing/SPRINT9_RELEASE_ACCEPTANCE.md), [phone checks](compact-workbenches/PHONE-CHECK.md) | Real devices, manual accessibility, performance, legal/privacy, restore/upgrade/rollback; assigned reviewers |

The later deletion-gate installation update supersedes older deployment-pending
paragraphs; it does not establish live deletion acceptance. Reconcile actual
target-environment configuration with read-only preflight before any activation.
No new hosted checks were run for this index.

## Backlog and verification

The [remediation plan](planning/FINDINGS_REMEDIATION_PLAN.md) maps every finding
to GP-01–16. First work covers GP-01/02 and portions of GP-04–07; the second batch
implements GP-08–10 foundations with the limits in its acceptance record. No learner,
hosted, legal, or physical-device gate is complete merely because code exists.

For each acceptance update record commit/build, environment, date, command or
human method, result, evidence, and owner. Keep current Next.js guidance in active
docs; `docs/legacy-angular/` remains historical reference.

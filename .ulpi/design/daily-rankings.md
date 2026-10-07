# Daily World Challenge and Rankings

Parent: [DESIGN.md](./DESIGN.md). Register: product. Direction: **Nocturne Orbital Console**. Foundation: existing Radix/shadcn controls and locked tokens.

> Every screen must read as the same product if placed side by side.

Design read: a short three-stop field exercise, followed by a trustworthy score ledger. The globe and orbital locator remain the signature, not a dashboard of promotional cards. Existing user references and palette stay unchanged; no new accent, font, radius, glass treatment or primary mode.

## Sprint 8 checkpoints

1. Deterministic daily content/answer/scoring contracts and ranking trust boundary. Pure foundation tests; no live database writes or competitive claims.
2. Daily runner, durable owner-separated progress/history, non-punitive streaks, spoiler-safe export and protected server issuance/submission/ranking path. Prepare additive SQL and deployment review; do not apply it automatically.
3. Rankings filters/states/own rank, notification queue, responsive/copy/privacy polish, complete browser and security acceptance.

## Daily flow and version contract

- Entry from Expeditions, Quiz and the default workspace; no fifth primary navigation item. URL `/?mode=expeditions&daily=YYYY-MM-DD`.
- Preview states UTC date, three stages, approximate effort and local/offline eligibility. One primary Start/Continue action; archived dates are practice, not today's competitive run.
- Exactly three ordered stages: locate a country, compare two supplied reference measurements, solve a destination clue. Reuse the typed expedition task controls/evaluator, source presentation and engine command adapter; never mutate Three.js from React.
- Date uses strict Gregorian `YYYY-MM-DD` with UTC conversion. Content, generator and scoring versions are separate exact identifiers. Same date and versions give the same tasks and option order on all clients/servers; no locale sorting, local timezone, live API, global random or mutable catalog dependency.
- Version 1 uses a small frozen snapshot based on sourced Capital Relay content. Comparison explicitly asks about bundled representative capital latitudes, not an entire country's climate or live population. Show reference-point labels and units. Facts/source/geopolitical release review remains a human gate.
- Score: 100 per correct stage, 20 per hint used once, zero floor. Scores are recomputed from ordered answers and hints; caller-supplied totals, correctness, ranks, owner or timestamps are not accepted as proof.
- Feedback remains visible until Continue. Focus its heading after submission and the new stop heading after continuation. Incorrect answers advance after an explanation. Completed stages offer non-mutating review.
- Refresh restores the same pinned date/version and feedback/hints. UTC rollover never changes a journey in progress. A new date appears after exit, explicitly; incompatible records are preserved and require an intentional restart.
- Device and verified-account progress remain separate. Save pending/failed checkpoints block unsafe mode/history/account/update changes just as expeditions do. Auth changes retain the pending original local owner until save/discard; no silent adoption.
- Offline results and imported/historical quiz summaries are personal learning records, never ranked. Competitive play requires a server-issued run for a verified owner and server-recomputed answers before a protected database transaction. Pure answer validation alone is not anti-cheat, rate limiting or accepted completion.
- History shows completed dates and personal bests. Streak is consecutive UTC completion dates, deduplicated; finishing yesterday still preserves a current streak before today's completion. No guilt copy or reset of lifetime achievements.

## Rankings flow and trust boundary

- Version 1 ranked quiz runs use the medium, ten-question format only; Daily uses its three-stage format. Other quiz lengths/difficulties remain personal learning until separately versioned competitive formats exist. Public names are protected-store-assigned `Explorer XXXXXXXX` pseudonyms, never raw profile names.
- Existing Rankings workbench becomes a bounded table-first ledger. Filters: daily/weekly/monthly/all-time and supported mode. Weekly starts Monday 00:00 UTC; periods use exclusive UTC end bounds. Daily Challenge is separate from each quiz mode; incomparable scoring/content versions never mix.
- Competition computes each owner's best accepted result in the period. Sort score descending, correct answers descending, server-measured duration ascending. Identical competitive values share a rank; deterministic owner/order keys only stabilize display, never break the visible tie.
- Source is exclusively the new protected acceptance path. Do not read client-writable legacy leaderboard scores or infer competitive trust from imported/cloud quiz summaries. Public projection exposes pseudonym and score, not email, raw answers, account UUID or private history. Own-rank lookup is authenticated and owner-derived.
- States: deployment unavailable with clear explanation; loading with retained filter context; empty with play action; ready table plus own position; offline with clearly dated cached read-only rows; refresh error retaining prior rows and Retry. Never show fake rows/ranks or a fake synced indicator.
- Filter changes cancel/ignore stale responses; one explicit Refresh. Account switch clears own-rank state immediately. New SQL/RPCs stay disabled until reviewed deployment and adversarial acceptance pass; no writes to Angular's legacy tables.

## Component and responsive contracts

- `DailyPreview`: date/goal/sources, availability, Start/Continue; native labelled actions and explicit error recovery.
- `DailyRunner`: validated snapshot, journey, pending state; answer/hint/continue/exit events; exactly one task and primary action. Existing three-stop route and text alternatives stay usable without WebGL.
- `DailyResult`: score, accuracy, hints, local active time, best and date history. Local/ranked status is explicit. Share is an explicit user gesture, exports only date/version and aggregate result glyphs; no answers, country targets, emails or owner IDs. No automatic uploads or clipboard writes.
- `RankingsWorkbench`: period/mode filters, status, semantic table, own-row summary, Refresh. Column headers and values have explicit units. Sorting/rank ties are described in text.
- Interactive docks inherit expanded expedition/Explore bounds: desktop maximum min(40dvh, 360px), narrow half/full internal scroll, collapsed 56px desktop/64px mobile. At short landscape preserve at least 45% viewport height for the globe. Do not overlay or reconstruct the globe.
- Mobile chrome uses short visual labels and full accessible names, 44px targets and safe-area insets. At 200% zoom keep actions, sources and feedback accessible with internal scroll; only data tables may scroll horizontally.
- Native radio/order/search alternatives, visible focus, polite status announcements, no every-second timer announcements. Reduced motion instant camera travel/static routes. Success/errors use icons and text, not color alone.
- Contrast remains DESIGN.md: primary text/surface 16.64:1, muted text/surface 8.53:1, inverse text/accent 6.30:1. No token overrides.
- Load runner/rankings code only when its surface is activated. Sources are bundled data and optional external further reading, never an offline completion dependency.

## Queue, polish and analytics

- One notification queue, no stacked duplicates; durable save errors stay in the relevant dock until resolved. Achievements are acknowledged explicitly, never dropped by a route change.
- Events require existing consent gates and allowlisted coarse fields (date/version, mode, stage type, correctness bucket, coarse time). No answers, precise camera trails, email or raw user identity. Sharing is not analytics consent.
- Final phase audits all four modes together at acceptance sizes, including error/offline/loading, icon-family/tokens/copy, help, source freshness and metadata. No invented social assets or claims of verified rank.

## Preflight and build handoff

Spec gate: one existing identity and signature, zero off-system visual values/new fonts/accents/banned layouts or functional emoji; four primary modes, at most two ranking filters, one primary task/action; loading/empty/error/offline/identity/version/refresh/history cases above; keyboard/focus/contrast/motion/44px alternatives defined. Composition varies between preview, task narrative, result strip/history and ranking table. All design-spec boxes are covered; implementation/browser/human evidence remains separate.

Scores (0–4): distinctiveness3, hierarchy4, consistency4, accessibility3, states4, copy3, restraint4, motion3 = 28/32; no axis <=2. Revision: explicitly separating local learning from issued competitive runs avoids false ranking promises; compact shared dock chrome protects the globe on mobile.

Target: `nextjs-senior-engineer` (existing expedition engineering agent). Implement exactly this spec. Theme the existing design system with locked tokens; do not redesign or reimplement primitives.

### Current handoff: checkpoint 2, local runner increment

- Add a lazy Daily World Challenge subview within World Expeditions, accessible from its library and Quiz setup; Explore offers a quiet secondary entry. Direct dated links validate UTC dates, reject future dates and label earlier dates Practice. No fifth navigation mode or panel over the globe.
- Keep preview, three tasks, feedback, review and results in the bounded shared dock. Preserve seeded option order when reusing `TaskControls`; its expedition presentation shuffle remains the default elsewhere. Country picking and camera highlights use the existing engine adapter; do not aim the camera at an unanswered locate task's answer.
- Root supplies `loadDailyProgress(owner, challenge)`, `saveDailyProgress(owner, challenge, journey, {expectedRevision, runId, activeMilliseconds})`, and `listDailyProgress(owner)`. Save returns ready/empty/incompatible/invalid/conflict, or throws for unavailable storage. Revisions prevent stale writes. Results/history are strictly local, with device and verified-account namespaces separate.
- Active hints, feedback and active elapsed time survive refresh. Pending saves disable task changes, exit and replay; failed saves retain the candidate answer and expose Retry or explicit discard/reload. Existing mode/history/account/worker guards must cover Daily. Resolve identity before loading; keep an original owner's pending save pinned on auth changes. Retain incompatible data and explain recovery without overwriting it.
- Replays start only after completion and preserve the personal best and completed-date history. Show a deduplicated UTC current/longest streak and date list, not punitive copy. Rollover does not mutate a pinned run; a fresh Today action resolves the new date after leaving the old run.
- Export is an explicit Download result action after durable completion. Root supplies a spoiler-safe aggregate-only text payload; no country targets/answers/profile IDs or sharing upload. Copy confirms that this is a local result, not a ranked score.
- Add Daily counts to the existing device-restore preview. No automatic account adoption/upload or database migration. Protected server issuance/acceptance and Rankings remain the next increment, not claimed as implemented here.
- Acceptance: keyboard and text-only completion; hint/feedback refresh; exact owner/day/version separation; save failure, stale-tab conflict and deliberate recovery; UTC rollover; seeded option order; device backup/restore privacy; desktop/narrow/short-height dock and one persistent globe canvas. Test visible actions and focus, not internal implementation details.

Preflight remains 28/32 with no axis <=2. Revision: splitting local runner acceptance from competitive deployment keeps availability and trust copy accurate while making Daily usable offline.

### Finish-Sprint-8 handoff

Implement exactly this spec on the existing Radix/shadcn structure and locked tokens. No new primary mode, overlay over the globe, accent, font, nested cards or functional emoji.

- Backend target: `nextjs-senior-engineer`. Finish server-issued medium/ten quiz runs (all four quiz modes), database-clock answer/timeout scoring, revision/request receipts, one owner/mode/date run, server-assigned bounded pseudonyms and SQL period/best-per-owner/competition-tie Rankings. Add additive proposal SQL only, persistent account request budgets and role/forgery/concurrency-contract tests. Never apply live SQL or read credentials. Public rankings project aggregates only, plus an authenticated own row outside the visible page. SQL must rank across all eligible accepted rows before taking the visible page; no arbitrary internal source limit.
- `/api/competitive-status` GET returns `{daily, quiz, rankings, signedIn}` booleans, no account identifiers. Disabled defaults return false without contacting Supabase. Enabled schema failures remain unavailable, not fake ready states. All competitive requests are private/no-store/no-referrer and excluded from the offline worker.
- `/api/daily` POST retains its existing action/view contract. Issue requires explicit `consent:true` and `expectedUserId` equality with the verified cookie actor (never owner override); resume/action are bound to the issued run. Add a public `DailyRunView` type. Persist each hint/answer/continue before exposing feedback. Request IDs and exact payload remain stable across retry. Stale retry hits receipt before phase/revision/expiry checks.
- `/api/competitive-quiz` POST uses issue `{operation:'issue',mode,consent:true,expectedUserId}`, resume `{operation:'resume',runId}`, action `{operation:'action',runId,expectedRevision,requestId,action:{type:'answer',answer}|{type:'skip'}|{type:'continue'}}`. Return `{source:'server-quiz-v1',run:RankedQuizView}`. View: `{id,mode,date,revision,phase:'answering'|'feedback'|'complete',index,totalQuestions:10,remainingMilliseconds,question:{id,type,prompt,choices?:string[],flagCode?:string}|null,feedback:{answer,correctAnswer,isCorrect,pointsEarned,explanation,countryId}|null,result:{score,correctAnswers,totalQuestions:10}|null}`. No private seed, future question, answer metadata or owner IDs before feedback. Medium time limit is 45 seconds, server-derived bonuses/timeout; local pause/timing never proves ranked completion.
- `/api/rankings` GET validates `RankingQuery` (mode, period, date, versions 1, limit<=100); response `{status:'ready',snapshot:RankingSnapshot,fetchedAt}` or unavailable/error. Optional own row derives only from verified cookie user; ignore owner overrides and do not borrow local/cloud legacy scores.
- Competitive UI target: existing expedition engineering agent. Add explicit optional Ranked play entry in today's Daily preview and medium/ten Quiz setup. Explain server storage, public pseudonym/result, no automatic local-history upload, online/expiry rules before consent. Keep local practice as default. Lazy shared API runner stays in the existing bounded dock. Resume via an owner-scoped local run-ID pointer; never cache private questions/answers as competitive proof or adopt another account's run. Clear response/state on actor change, pin pending requests, block unsafe navigation/account/worker updates; Retry sends exact request, Resume refreshes authoritative state, explicit exit/discard never uploads local data. API failure/offline/expiry keeps local practice available. Reuse text-country search, seeded radio order, focus headings, engine commands and no-WebGL alternatives. Results/review are aggregate/answer feedback only after acceptance.
- Rankings/polish UI target: existing UI engineering agent. Lazy table-first Rankings dock with two labelled filters (period/mode), UTC context, one Refresh, true loading/empty/deployment-unavailable/offline-with-dated-snapshot/error-with-retained-rows states and own-rank strip. Clear own state/cache on account change; cache public rows only and revalidate schema/query/date before showing an offline snapshot. Explain shared competition ranks and score/time units. Anonymous visitors may read public rows; no false sign-in prerequisite for viewing. Add sources/help through progressive disclosure, not another overlay.
- One workspace notification queue, explicit dismiss/acknowledge, deduplicate by event key and retain achievement notices across mode changes. No auto-dropping earned notices or stacked toasts; durable save errors remain in their dock. UI agent builds the presenter; root supplies queue/analytics privacy contracts. Route/camera/high-frequency state must not trigger announcements. Events are consent-gated, coarse allowlisted fields, no network analytics provider introduced or raw identities/answers/locations logged.
- Product pass: four modes at desktop, narrow and short landscape/200% sizes, keyboard/no-WebGL/reduced motion, help/copy/metadata/source-date truthfulness. No invented freshness/release/anti-cheat claims. Keep heading/44px targets, existing palette/type/spacing, internal dock scroll and persistent canvas. Reuse existing account/provider gates; human screen-reader/content review and live migration approval are explicit release gates, not fabricated local successes.

Preflight: 28/32, no axis <=2; four primary modes, two ranking filters, one primary task/action, zero off-system tokens/icons/fonts. Revision: explicit optional competitive consent and separate local/server runners prevent local-history upload and false verified-score claims. Acceptance includes contract/unit/PostgreSQL privilege tests, mocked browser competitive flows, real disabled-route smoke, all-mode responsive/axe evidence and a deployment/rollback checklist. Local implementation completion and live deployment approval must be reported separately.

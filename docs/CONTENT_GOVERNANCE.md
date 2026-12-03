# Content evidence and corrections

Updated 2026-10-27. Engineering gates detect missing or stale review records;
they do not establish factual accuracy, licensing, or human approval.

## Expedition publishing

`pack()` defaults to draft. Each bundled release explicitly supplies its review
record, naming role, reviewed date, content version, SHA-256 revision digest and
a Markdown evidence file under `docs/`. Content includes prompts, answers, hints,
explanations, route text, sources, versions and assets; the review object itself
is excluded from its digest. Editing any of that content invalidates the record.

1. Edit a draft pack; assess its objective, answer ambiguity, hints, explanations,
   non-canvas wording, geopolitical framing and cited sources.
2. Record the reviewer role, exact checked claims/sources, limitations, dates,
   attribution/licensing status and outstanding human review in a docs ledger.
   Source access dates must describe actual checks, not the date code was built.
3. For meaningful learning-content changes, increment the content version and
   matching catalog descriptor. Preserve existing checkpoints and earned stamps;
   the existing version mismatch flow offers a compatible restart rather than
   regrading old attempts.
4. Run `pnpm expeditions:digests` to inspect candidate fingerprints. This command
   does not approve anything or write review records. After review, explicitly
   record the matching version/digest/date/role/evidence in the release record.
5. Run `pnpm expeditions:validate --release --catalog` and the content tests.
   CI enforces this validator. Runtime loading also checks version-2 review
   fingerprints before caching a pack. The v1 parser remains backward compatible;
   that compatibility is not current release approval.

The five migrated records preserve the earlier October 13 **agent** review in
[question quality](expedition-question-quality.md), with the older source ledger
in [content review](testing/EXPEDITION_CONTENT_REVIEW.md). Fingerprints were
recorded October 27. They are not fresh source re-verification or human sign-off.
Human geopolitical, accessibility, factual and licensing review remains a release
gate. A fingerprint detects edits; it is not an authentication signature.

Review ownership: assign a content maintainer and a separate human release
reviewer before public rollout. Proposed cadence: review every changed pack before
release and audit the unchanged source ledger at least quarterly; the product
owner must confirm that cadence and staffing. Correctness problems take priority
over adding packs. Do not mass-change reviewed dates to satisfy validation.

## Country and territory observations

The canonical catalog consists of `COUNTRY_IDENTITIES` joined to packaged country
records. It includes countries and territories; its size is a product coverage
count, not a claim about the number of sovereign states or political recognition.
Kosovo uses stable application ID `XKX` mapped to legacy `UNK`. Geometry coverage
is separate and must not be used as the fact-catalog denominator. Display totals
derive from `COUNTRY_CATALOG`.

`indicatorObservation()` exposes value, unit, reference year, original source,
quality and catalog snapshot per population/area/GDP/life-expectancy/HDI/happiness
indicator. Existing numeric fields remain compatible with sorting, quiz questions,
saved history and comparisons. Missing remains null; zero remains zero.

The legacy generator did not preserve per-value source URLs/years. Its `manual-*`
tags describe curation, not original publishers; global source lists and the
October 2025 generation date cannot establish individual observation years.
Current facts therefore expose unknown original sources/years and unverified
quality. Existing generated "verified percentage" comments are not quality proof.
GDP's original price/PPP basis is unspecified; its evidence UI says so.

New refreshes must supply per-indicator evidence with the exact reference year,
publisher/report URL, unit/basis and quality; match the value to that source and
review redistribution rights before changing the packaged dataset. Keep old
completed question snapshots intact, version materially changed content, and add
data-normalization/sorting/quiz tests. Never assign a blanket year or publisher
to fill missing evidence. No live fetching or new data licensing is introduced
by this implementation. A refreshed, fully sourced dataset remains follow-up work.

## Correction intake

For a repository issue, include the country/indicator or pack ID/content version,
question/stop, observed wording/value, expected correction, and primary-source
evidence. Omit account details and private progress exports. Maintainers should
triage task-blocking or misleading claims first, record the decision in the
ledger, version the fix where necessary and rerun release validation. A public
support/contact channel still needs an operator-owned release decision.

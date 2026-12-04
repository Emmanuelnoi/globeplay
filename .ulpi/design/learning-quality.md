# Learning quality — second batch

Bind to Nocturne [DESIGN.md](DESIGN.md) and compact workbenches. No new palette,
fonts, icons, decorative cards, or animation. Use existing workbench header,
scrollable body, persistent task actions and Radix dialog behavior.

## Review later

Your learning offers due concepts after a pending quiz and before unfinished
device journeys. Show later recall separately from completed quizzes. Review opens
inside Quiz Arcade at `quizView=due`; active quizzes must be continued/stopped
first. Do not replace their state or start another scored session.

One prompt at a time; labelled radio answers or a country select work without
WebGL. Flags reuse packaged SVG assets with neutral alt text. No timer, score,
streak penalty, or rank. Explicit Confirm saves before feedback; explanations and
correct answers appear only after the save succeeds. Continue advances to the
next due item. Back returns to quizzes. Focus the new prompt/feedback heading.

Loading, no due items, read failures, save failures and stale revisions have clear
text. A failed save keeps the exact answer locked for retry with the same receipt;
Refresh deliberately discards that pending request and reloads the queue. Never
say saved on an error. Collapse retains state; actions leave the accessibility
tree while collapsed. Dialogs/history pause the underlying quiz runtime.
Suppress account-conversion prompts during review so the task retains its globe
and feedback space. Opening an evidence disclosure scrolls its beginning into
the containing pane while keeping focus on its native summary.

Only completed native, non-practice, unclaimed device quiz mistakes are eligible.
Practice/legacy imports/account-owned or claimed records do not become review
proof. One concept per country/skill/fact/direction, with the newest eligible miss
as its source. First review is after 24 hours; correct recall multiplies spacing
by three up to 30 days, incorrect recall schedules another day. These are a simple
initial schedule, not a validated learning intervention.

## Indicator evidence

Country facts offer an individually named Source & year disclosure beside each
numeric indicator. Comparison has one secondary evidence disclosure shared by
table/chart views. Show reference year, original source, unit, and quality. The
snapshot date must never stand in for the reference year. Unknown evidence is
explicit; manual curation is not verified provenance. Respect touch targets,
focus rings, native disclosure keyboard behavior and scrollable narrow layouts.

Editorial fingerprints are implementation details and do not appear as learner
badges or claims of human approval. New content defaults to draft; existing agent
review evidence remains honestly labelled and human release review stays open.

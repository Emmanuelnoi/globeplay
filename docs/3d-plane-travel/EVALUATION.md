# Evaluation protocol

The measurements below describe the original six-second pilot. See
[FOLLOW-UP.md](FOLLOW-UP.md) for the four-second revision, dock fixes and new
learning flow. Physical-device and learner evaluation remains outstanding.

## Compare the same route

Pilot: /?mode=expeditions&expedition=wonders-of-the-world
Baseline: same URL with &travel=instant. The override affects only this pilot;
all existing saves and other route transitions use the same behavior.

Play through Petra, Taj Mahal, Great Wall and Great Barrier Reef. Compare the
transition to Serengeti. Use fresh browser contexts or replay, not changes to
stored answers. Also test mid-flight reload, skip, drag, hidden-tab return,
mode changes and WebGL context loss. Repeat with reduced motion and WebGL off.

## Local measurements

The terminal flight report is exposed on canvas.globe-canvas as data-flight-report
(JSON); browser tests attach reports. The application does not upload reports
or save them to learner progress. Automated verification saves local files.
Reports include completion reason, visible elapsed time, frame interval median/
p95/worst, CPU render-frame median/p95, sample count, draw calls and GPU resource
counts before/during/after. Frame intervals indicate delivery smoothness; CPU
frame measurements include Three.js submission, not GPU completion. Exclude
suspended intervals. Bound sample arrays to prevent diagnostic memory growth.

Run at least five baseline and five pilot journeys on the same build/device,
viewport and quality tier after warmup. Compare median and tail behavior,
canvas retention and geometry/texture counts. Route geometries upload lazily
following setRoute: the preflight sample can precede the seven new route uploads.
Verify the four pilot geometries disappear from the during-flight count, and
compare settled destination counts with the instant baseline. Record hardware,
browser, build, power mode and thermal state. Do not interpret software WebGL/mobile emulation
as physical-phone evidence or a timing assertion as a learner-value result.

Suggested investigation gates: no sustained frame delivery below 30 FPS on
supported physical devices; no retained pilot geometries/textures; no errors,
lost progress or extra answers; return to demand-render idle after arrival.
Treat gates as provisional and record the distribution, not only an average.

## Learner value

Counterbalance baseline-first and pilot-first with 5–8 participants. Ask them
to identify the ocean crossed, direction of travel and relative distance;
record accuracy, enjoyment (1–5), motion comfort, skip usage, perceived delay,
and preference after both versions. Measure time until the next answer.
Do not infer retention improvement from enjoyment alone.

Retain if most participants prefer flight, route understanding is at least as
good as baseline, motion discomfort is uncommon, and performance gates pass.
Shorten or make opt-in if delay/skip rates dominate. Remove if performance or
comfort regresses without demonstrated value. Expand only after this review.

## Validation results

2026-10-11: production build, typecheck and lint passed. The full unit suite
passed 724 tests; a subsequently added route-ordering regression and the
changed component tests also passed. Browser scenarios passed for completion,
skip, reload during/after flight, reduced motion, WebGL unavailable, context
loss, navigation, pause/resume, drag release, canvas retention and idle return
in desktop Chromium and Galaxy S9+ emulation. Axe found no travel-view issues.
The existing desktop expedition regression passed across all five task types,
including feedback reloads, completion stamps and stable canvas identity.
Failed early browser runs identified a route-publication race (fixed), a
pre-upload geometry baseline assumption (corrected), and drag coordinates
outside the visible desktop canvas (hit-tested in the final check).

Initial local samples are preserved in [results](./results/README.md). Both
returned to 26 geometries / 3 textures, matching the instant destination;
the pilot's four geometries were released. Frame delivery was uneven in these
headless runs, despite low CPU submission time. There is no baseline active
frame-timing distribution yet, so this cannot isolate the plane's GPU cost.

Physical-device and learner evaluation remain open; no claim of net learning
benefit or rollout readiness is made yet.

## Reproduce automated checks

```sh
pnpm typecheck
pnpm lint
pnpm test:run
pnpm build
pnpm e2e e2e/flight-pilot.spec.ts --project=chromium --project=mobile-chromium
pnpm e2e e2e/expeditions.spec.ts --project=chromium
```

Playwright retains an in-flight screenshot and JSON performance attachments in
`test-results/`. Visibility suspension in the automated pilot test is simulated
with a document visibility event; verify actual background tabs on hardware too.
The first cold build needs Next's CSS worker to bind a local port; sandboxed
execution may need permission to run the build and browser server.

## Visual observations to include in human review

The saved screenshots show the plane and skip action clearly. At the 320-pixel
mobile viewport, the existing floating About control overlaps part of the lower
dock/progress area; the skip action and distance remain accessible. The
illustrative-estimate note can require dock scrolling at short desktop heights.
Include these layout constraints in the pilot review before wider rollout.

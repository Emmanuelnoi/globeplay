# Globe loading and unavailable states

Every screen must read as the same product if placed side by side.

## Design read

Nocturne Orbital Console, technical/utilitarian. Replace the project's original CSS placeholder sphere with an honest instrument-like progress bar in the observation field. Preserve existing navy tokens, Manrope/IBM Plex Mono, Lucide, radius and orbital orientation. No fake continents, marketing gradients, extra decorative cards or spinner masquerading as completion. Existing references suffice.

## Flow and data contract

- Initial module/renderer setup: labeled progress bar, Starting globe, 0% or indeterminate until resource stages are known. Caption explains preparation; keep bottom search/comparison useful.
- Loading: thin blue bar and clearly visible current-stage label, Loading map textures / Preparing country boundaries / Building globe geometry / Preparing globe. A small percentage may accompany deterministic setup progress. Do not invent byte-download progress or advance with timers.
- Instrument actual initialization completion: both texture requests, boundary preparation (existing worker/main-thread milestones), and final scene-ready milestone. Aggregate these tasks so boundary completion NEVER reports 100% while textures are still pending. Keep aggregate monotonic on worker fallback. Settled optional resource failures count as completed fallback work, preserving existing graceful degradation. Do not redesign texture/geography loading or throttle it.
- Ready/degraded: remove loading panel once real scene is usable. Retain existing boundaries-unavailable/retry strip; no loading placeholder over a working degraded globe. Surface existing degraded status honestly.
- Context lost/recovering: same panel says Restoring globe with indeterminate progress, not the old completed percentage. Preserve the same canvas and automatic recovery lifecycle.
- WebGL unavailable: compact terminal state with Lucide icon, heading 3D globe unavailable, readable impact explaining WebGL/browser capability, Retry globe button and guidance to use search/comparison below. No progressbar, fake globe or Static globe label in terminal failure.
- Initialization error: distinct Could not load globe message, Retry globe and same working text fallback. Do not claim all errors are lack of WebGL.
- Retry: retry ONLY the globe in place after proper disposal, without page reload, URL loss, wiping comparison/discovery, or unmounting workspace. Disable concurrent retries; reset progress/status, abort old callbacks with existing active/disposed guards. Initialization effect may depend only on explicit retry generation, never modes/countries/search. Focus must remain accessible on state replacement (loading panel focus fallback when retry button disappears).

## Components and geometry

One center-aligned status block on the dark observation field, readable width max320–360px and at least12px horizontal clearance on320px. Use ruled linear hierarchy, not nested decorative cards. Progress track8px, electric-blue fill, existing6px control radius; label14px, metadata12px mono. Failure primaryRetry44px, supporting copy and no artificial geographic image. Constrain height to available field; short landscape is compact and internally scrollable if necessary. Keep side facts and globe controls separate/non-overlapping; no page overflow. Remove all obsolete placeholder-only CSS and duplicate loading labels.

Native progress or roleprogressbar with accessible name/value, indeterminate aria-valuenow omitted. Announce stage changes politely, not every percent; percentages not live. No focus trapping/stealing except preserving focusedRetry when replaced. Reduced motion disables indeterminate sweeping if used; static unknown-progress bar still labeled. Existing text/background18.86:1 and muted9.67:1; verify real states withaxe.

Reserve the lower control area when centering feedback. On narrow portrait screens with a selected country and no interactive scene, stack feedback and country facts inside the observation field with internal scrolling; do not squeeze feedback into the thin strip beside the country card. Restore the normal globe layout when ready. Short landscape retains separate left feedback/right facts.

## State/edge coverage and preflight

Cold/cached load, slow textures, slower boundaries, failedtexture fallback, failedboundaries degradedscene, unavailableWebGL, unexpectederror, Retry success/failure, midload disposal, contextrecovery, offline search, modes/history, 320portrait and568landscape. Navigation4, one search field, one failure primaryactionRetry; disclosure/compare unchanged. Three layout families: observation field, linear status, table. No new off-system colors/type/radii, fake success, buzzwords or numbered visible kickers. Scores: distinctiveness3, hierarchy4, consistency4, accessibility3, edgecoverage4, copy3, restraint4, motion3=28/32. Revision: resource aggregation avoids boundary-only 100% and terminal failure never displays a loading indicator.

## Engineering handoff

Target nextjs-senior-engineer, existing Button/Icon/Radix foundation. Implement exactly this spec; do not redesign existing components. Engineer owns production/tests; main owns visual review and stable full build/browser checks. Unit tests for loading vs terminal vs recovery states, aggregatependingtextures, retry isolation, focus and nofakeplaceholder. Browser tests hold/release real texture requests to screenshot progress, force unavailableWebGL, verifyRetry/search usable and state preserved, verify automatic repeatedcontextrecovery resources. Update old placeholder-name expectations rather than weakening lifecycle assertions. No new dependencies, camera/lighting changes, commit/push/PR or Sprint4. Keep all current local UX work intact.

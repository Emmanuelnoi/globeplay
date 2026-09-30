# ADR 0002: Retain indexed polygon picking

Status: accepted for Sprint 3. Date: 2026-09-30.

## Decision

Keep Earth raycast → local geographic coordinates → indexed polygon lookup. Reject replacing it with the existing GPU-ID map for this sprint. Canonical identities, polygon holes, islands, oceans, and antimeridian behavior have regression tests; search remains the non-WebGL alternative.

## Evaluation

Local Node 22 / Three 0.186.1, 10,000 deterministic worldwide queries after 1,000 warmups, packaged 50m topology:

- Index construction including parsing: 138 ms (off the interaction path; geography decoding already uses a worker).
- Polygon query median: 0.0023 ms; p95: 0.205 ms; worst: 53.3 ms. The single worst sample includes runtime scheduling/GC noise; there is no flaky timing assertion.
- The old lookup contains 235 entries but only 225 map directly to canonical catalog codes; 14 of the 239 catalog IDs are absent, including France, Norway, and Kosovo. No canonical parity is assumed from its entry count.

An isolated browser prototype renders a nearest-filtered, raw-color ID-textured sphere into a 64×64 RGBA target and synchronously reads one pixel (20 warmups + 100 samples). Headless Chromium desktop: median 2.1 ms, p95 7.8 ms, max 18.9 ms. Mobile emulation: median 2.4 ms, p95 6.5 ms, max 14.9 ms. It returned 22 distinct encoded IDs. Prototype routes and assets are test-only, not application code.

These are not apples-to-apples end-to-end timings: CPU figures measure polygon lookup, not Earth raycast; GPU figures include rendering/readback. Mobile emulation is not physical-phone GPU evidence. Three's installed `WebGLRenderer.js` recommends asynchronous readback where possible; that alternative and real hardware are not benchmarked here. Results do not establish universal CPU superiority.

## Consequences / revisit gate

No extra picking render target, ID texture download, or readback synchronization enters the production lifecycle. Comparison outlines use one preallocated buffer and five pooled markers. Revisit GPU picking only with a regenerated canonical ID asset, landmark/island/ocean parity tests, asynchronous stale-response handling, lifecycle disposal tests, and end-to-end physical-device benchmarks showing a material benefit.

Reproduce:

```sh
pnpm exec vitest run src/lib/globe/globe-picking-evaluation.test.ts --maxWorkers=1 --reporter=verbose --silent=false
pnpm build
pnpm e2e e2e/picking-evaluation.spec.ts
```

Browser results are attached as `gpu-picking-benchmark.json`. Timing values vary by machine/load.

# Mobile performance check

Run against a production build:

```sh
pnpm build
pnpm exec playwright test e2e/mobile-performance.spec.ts --project=mobile-chromium
```

The test emulates Galaxy S9+ touch input with 4 logical cores / 4 GB capability hints, a 4× CPU slowdown, 1.6 Mbps download, 150 ms latency and a cold HTTP cache. It checks search during globe setup, canonical country selection by touch, drag-versus-tap behavior, the low rendering tier, a single canvas, stable GPU resources and rendering stopping when idle. Timings are recorded, not brittle pass/fail FPS targets. Results and screenshots are generated in `test-results/`.

## Local baseline, 2026-10-01

Before constrained-device texture selection: setup 24.66 s; workspace hydration 4.12 s; automated search/selection during setup 0.63 s. Main texture transfer: 2,567,070 bytes, 5,400×2,700 pixels, despite the `earth2048.jpg` filename. Renderer geometry/texture counts: 19/3. These are one-run diagnostic measurements on the host, not product guarantees.

After low-tier-only `earth-mobile.webp` (2,048×1,024, WebP quality 88): setup 11.41 s; hydration 4.65 s; automated search/selection during setup 0.48 s; touch-selection round trip 0.25 s. Main texture transfer 327,204 bytes, about 87% smaller; estimated decoded RGBA storage falls from 58.3 MB to 8.4 MB before mipmaps (dimensions × 4 bytes, not measured GPU memory). Large-country touch selection and drag suppression passed; geometry/texture counts remained 19/3, one canvas, and idle rendering stopped. Balanced/high tiers retain the original asset. Setup improvement is an indicative single-run comparison, not a guaranteed percentage or real-device frame-rate claim.

## Limits and physical-device release check

Desktop Chromium emulation does not reproduce a phone GPU, thermal throttling, memory pressure, browser chrome, virtual keyboard or radio connection. CPU throttling can also penalize the host's software renderer and browser automation; reported render rates are not evidence of real-phone FPS. Worker requests may differ from page resource timing visibility. Repeat runs before comparing small timing differences.

Before release, use an actual mid-range Android device and iPhone/Safari: cold-load on a slow connection; search while loading; drag/pinch without accidental selection; tap a large country, island and ocean; open/close facts from both search and globe; add/remove five compared countries; check keyboard/dock overlap; rotate for several minutes; background/restore the app; record frame time, memory and any thermal slowdown. No physical-device result has been recorded yet.

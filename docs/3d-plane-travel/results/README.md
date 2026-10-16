# Initial local pilot results — 2026-10-11

Build: RWrvRPd3P_TwvgobIOgyQ, Node 22.22.3, Next 16.3.8, Three r186,
Playwright 1.63.0. Headless Chromium on the local Mac; mobile is Galaxy S9+
emulation, not a physical phone. Desktop viewport: 1280×720, DPR 1; mobile:
320×658, emulated DPR 4.5 (engine quality caps still apply). One retained sample
per profile. Screenshots
and axe checks run during simulated suspension and are excluded from the flight
clock. The drag check deliberately releases camera follow.

| Profile | Visible time | Frames sampled | Frame median / p95 | CPU frame median / p95 | Geometry before / during / after | Textures |
| --- | --- | --- | --- | --- | --- | --- |
| Desktop, balanced tier | 6,000 ms | 58 | 100 / 133.4 ms | 0.7 / 1.0 ms | 19 / 30 / 26 | 3 throughout |
| Mobile emulation, low tier | 6,000 ms | 119 | 33.4 / 100 ms | 0.6 / 0.9 ms | 19 / 30 / 26 | 3 throughout |

The existing route uploads seven geometries after the initial sample. The
flight adds four geometries and four draw calls while visible; all four
geometries are released at arrival. Both instant baselines settle at 26
geometries and three textures as well. The after-report draw-call value is
from the last flight submission, not the next idle frame.

These single headless samples show uneven frame delivery and do not meet the
proposed smoothness target. CPU submission time does not measure GPU cost.
The instant baseline JSON records resources/render counts rather than a
comparable active frame-time distribution. Do not attribute all frame delay
to the plane or claim a performance win from these results. Physical-device
paired measurements and learner evaluation are needed before expansion.

- [Desktop flight report](./desktop-chromium.json)
- [Mobile flight report](./mobile-chromium.json)
- [Desktop instant baseline](./desktop-instant.json)
- [Mobile instant baseline](./mobile-instant.json)
- [Desktop in-flight screenshot](./desktop.png)
- [Mobile in-flight screenshot](./mobile.png)

Decision: retain the single-leg pilot for evaluation; keep every other leg on
the current transition. The user has not approved expansion.

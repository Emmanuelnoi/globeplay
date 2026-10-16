# Follow-up verification — 2026-10-13

The four-second pilot remains limited to Great Barrier Reef → Serengeti.

Flight diagnostics were captured by the desktop and emulated Galaxy S9+
Playwright correctness tests on production build `FL42TbJX55A4HZ2mqPZA8`.
Both completed 4,000 ms of visible travel, released four flight geometries
(30 during → 26 after), retained three textures, and returned to idle after
camera release. Pausing, screen-reader announcements, keyboard focus, and
accessibility checks passed. `after.drawCalls` records the last submitted
flight frame, not an idle render; see the original evaluation notes.

These are single, uncontrolled headless samples with other validation work on
the host, including an intentional visibility pause for screenshots and axe.
Desktop frame intervals were 400 ms median / 933 ms p95; emulated mobile was
67 ms median / 450 ms p95. They do not demonstrate smoothness or a performance
improvement. Retain the physical-device comparison requirement; do not use
these samples to justify adding more flights.

- [Desktop diagnostic JSON](desktop-flight.json)
- [Mobile diagnostic JSON](mobile-flight.json)

Final question and source screenshots are recorded here after verifying the
prompt cleanup. The build used for those screenshots is listed in the follow-up
validation section.

## Final UI evidence

Production build `D6ugcB5QIRzw_OFS9Yeq3`; both desktop and mobile checks passed.

- [Desktop question](desktop-challenge.png)
- [Mobile question](mobile-challenge.png)
- [Desktop sources](desktop-sources.png)
- [Mobile sources](mobile-sources.png)

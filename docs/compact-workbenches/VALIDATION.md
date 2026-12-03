# Compact workbenches validation

Scope: all four primary bottom workbenches, following [the design spec](../../.ulpi/design/compact-workbenches.md). Browser verification uses the local development app and existing local test profile. No production deployment.

## Baseline

At 1423×823, the expedition dock measured 362px, with its globe stage 461px. The other modes similarly filled the existing 44dvh cap. Explore's tool disclosures pushed comparison below the fold. A saved quiz recovery banner and stacked statistics pushed Start quiz below the fold. Rankings' unavailable state still stacked filters, date, status, Practice and version metadata.

At 390×844, expedition body space was consumed by account ownership, a travel preference box, manifest heading, totals and Filter, leaving route actions below the fold.

## Verification record

Screenshots are local Chrome viewport evidence, not physical-device validation.

| Mode | Desktop height (1423×823) | Narrow height (390×844) |
| --- | ---: | ---: |
| Explore | 213px | 275px |
| Quiz setup | 256px | 274px |
| Expedition library | 296px | 338px |
| Rankings unavailable | 237px | 313px |

Expanded details, saved recovery and loaded result tables may require more space or internal scrolling. The expedition list now spends that space on usable route rows, with mobile Preview/Continue actions visible beside titles. Short landscape (844×390) caps the dock at 156px and leaves a 234px stage. No page horizontal overflow was observed in the measured states. One canvas remained mounted across mode changes.

Verified in the browser: search results and Escape dismissal; full-width geography/Journey disclosures; mobile Quiz format and difficulty selects; keyboard Space toggling Options with secondary actions removed from the accessibility tree when closed; ranking period selection and metadata disclosure; expedition filtering, preview and explicit expanded-height toggle. A native-details content-wrapper issue found during review was corrected: Journey content measured 366px inside a 366px tools row, and Filter content measured 366px inside the 390px padded dock.

Meaningful contrast uses existing product tokens: primary blue buttons retain dark inverse text, secondary controls use brighter text and solid stronger surfaces on hover, selection is indicated in text/state as well as color, and focus has a 2px blue outline. Lucide icons mark Options, saved quizzes and Daily Challenge. No new palette or font families.

Checks: 124 test files / 813 tests passed using `pnpm test:run --maxWorkers=1 --testTimeout=20000`; relevant TypeScript/ESLint checks and scoped formatting pass. Initial concurrent test runs timed out under resource contention; the serialized full suite passed without changing test configuration. Final `pnpm build` passed with Turbopack, prerendering all 25 pages and generating the offline worker.

## Screenshots

### Explore

![Explore desktop](explore-desktop.jpg)
![Explore narrow](explore-mobile.jpg)

### Quiz

![Quiz desktop](quiz-desktop.jpg)
![Quiz narrow](quiz-mobile.jpg)

### Expeditions

![Expedition desktop](expeditions-desktop.jpg)
![Expedition narrow](expeditions-mobile.jpg)

### Rankings

![Rankings desktop](rankings-desktop.jpg)
![Rankings narrow](rankings-mobile.jpg)

## Persistent-action and shortlist follow-up

Requested changes: a shared card header/action layout; the first three matching routes prioritized by unfinished, new and completed groups; and primary task controls outside the card's scrolling content. Task actions retain their existing handlers, explicit native form associations, and save/owner/disabled guards. Secondary Quiz actions use a labelled disclosure. Native Journey disclosure gates its action host so closed content cannot expose controls.

Follow-up checks passed: 69 targeted tests across 10 files, TypeScript, ESLint and the production build. The relevant test run includes catalog order/toggle/filter reset, native submit association, non-submit secondary actions, native-details hiding, action-host cleanup and feedback Stop/cancel showing exactly one footer. Existing save/owner/competitive/Daily/custom journey component tests also passed.

Browser checks on the production build:

- Quiz at 390×844: selecting an answer scrolled the body 61.5px while the footer stayed at y715–772. Opening More actions retained outer scrollTop 0 and the header stayed in place. Clear, Confirm, Next, Stop and cancel worked. A browser-found double-footer feedback Stop bug was fixed and retested.
- Expedition Preview: expanding itinerary left Start at y705–772. Native Confirm submitted the current form; feedback kept Continue available. Returning to the library removed task footers.
- Catalog: 3 routes initially, 5 expanded, 3 reduced; narrowing to capitals gave 1, then clearing reset to 3. Show fewer restored focus to View all. A saved unfinished Capital Relay appeared first.
- Short landscape 844×390: card 156px, footer 61px, More actions panel y242–334 inside card y234–390. No outer-card or page horizontal scroll.
- Reduced available height 390×500: focused search input remained at y315–359 with results accessible. This simulates available keyboard space; it is not an actual software-keyboard test.
- Closed Journey exposed no Start button; opening exposed one; closing removed it. Collapsing a running dock removed task actions from the accessibility tree. One canvas remained across navigation.

The build was verified from `/private/tmp/globeplay-dock-verify-local`, an exact local source snapshot, because the synced workspace contained offloaded dependencies and conflict copies of generated build caches. Dependencies were restored from the existing frozen lockfile without upgrades. Source hashes were compared to the working tree; no source differences were found. The local preview runs this verified build; no production deployment or Git push was performed.

Physical-device availability and the real-phone test sequence are tracked separately in [PHONE-CHECK.md](PHONE-CHECK.md). No physical phone/controller was available, so that part remains pending. Responsive desktop-browser evidence is not a physical-phone result.

### Follow-up screenshots

![Final local preview](followup/final-preview.jpg)

![Three-route catalog](followup/routes-shortlist-desktop.jpg)
![Mobile task menu](followup/quiz-more-mobile.jpg)
![Persistent Quiz Next](followup/quiz-feedback-mobile.jpg)
![Persistent Expedition Start](followup/expedition-preview-mobile.jpg)
![Persistent Expedition Continue](followup/expedition-feedback-mobile.jpg)
![Short landscape actions](followup/quiz-actions-landscape.jpg)
![Feedback Stop confirmation](followup/quiz-stop-confirmation-mobile.jpg)
![Reduced-height search](followup/search-reduced-height.jpg)

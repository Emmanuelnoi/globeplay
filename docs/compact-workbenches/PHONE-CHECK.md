# Phone validation

## Physical-device availability

No physical phone was identified in the local USB inventory. The session exposes desktop Chrome browser automation only. Android's `adb` is unavailable, and Xcode's device-listing utility is unavailable. These limits mean a responsive desktop-browser check cannot be reported as a physical-phone pass.

## Required real-phone pass after implementation

Record actual phone model, OS/browser versions, viewport/orientation and tested build URL. Use a secure preview URL for all interactive flows; a plain HTTP LAN address may not provide browser APIs that require a secure context.

1. Explore: focus Country or capital so the software keyboard opens. Search Ghana, navigate results and dismiss the keyboard. Confirm search remains reachable and the page does not overflow horizontally.
2. Quiz: choose Capital match, start a short practice quiz, select an answer, scroll both directions and confirm that Confirm answer stays visible. Clear/confirm/feedback/next must each work once. Check the paused state and stop confirmation; avoid counting an unfinished run as completed.
3. Expeditions: confirm three initial routes and View all routes, expand/reduce and filter. Open a route preview. Scroll long objectives/itinerary while Start/Resume remains available. During answering/feedback, Confirm/Continue remains accessible while task text scrolls.
4. Rotate to landscape and back. Confirm card actions stay above bottom navigation and device safe areas, focus stays visible and only one globe canvas exists.
5. Increase text size, use keyboard/VoiceOver/TalkBack if available, and enable reduced motion. Check explicit labels, selected/expanded/busy state and focus order.

Physical result: pending an available device and secure test URL. Record responsive-browser results in VALIDATION.md separately.


## Checks completed after implementation

Desktop Chrome responsive checks passed at 390×844, 844×390 and 390×500 (reduced available-height simulation). Search focus/results, task selection/submit/feedback, persistent footer geometry, native menu keyboard operation, route shortlist/filter reset and collapse/disclosure hiding were checked. The software keyboard, actual touch behavior, mobile Safari/Chrome and device safe-area behavior still require a real phone.

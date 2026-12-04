# World Missions · Disaster Response

> Every screen must read as the same product if placed side by side.

Design read: a technical field map makes terrain and weather constraints visible before a dispatch. Follow the locked [Nocturne Orbital Console](DESIGN.md) identity and existing Radix and shadcn-derived primitives. Use the orbital locator once at the supply depot. The fictional Alder Bay map is the focal point. The terrain contours, river, coastline and dispatch lines each explain the routes available to the player.

## Entry and layout

- Put a **World Missions** entry with a **Try Disaster Response** button at the top of the Expeditions library. Keep the existing library and the two earlier prototype entries underneath. Use `/?mode=expeditions&game=disaster` and the existing history and owner boundary.
- Use a lazy-loaded mission workbench within the persistent globe workspace. The globe remains mounted. The local, fictional map is a separate, non-WebGL schematic so its locations cannot be mistaken for real geography. Use an expanded dock with a scrollable body and an easy-to-find back action.
- On desktop, make the map the larger side of an asymmetric dispatch console, with an adjacent decision column. On phones, stack the map above the decision controls and keep all content reachable without horizontal scrolling. Use a single ruled list for supply needs or dispatch history. Every mission action has a text label.
- Use actual ship, truck and helicopter Lucide icons where they clarify controls. Draw the map with CSS or Canvas using the scenario's geometry. Show the depot, three named settlements, distinguishable terrain and the last dispatched route. Supplement route color with line style or text. The map is accompanied by text with destination, delivered and required kits, route condition, distance and payload. The map can be read without interaction.

## Rules and route data

Five turns, two sorties per vehicle, one dispatch or wait per turn. No real-time clock. A truck carries up to six kits, a boat up to five and a helicopter up to four. The Reedbank boat route is limited to four kits by the shallower upstream channel. Each dispatch delivers the lesser of the route capacity and the remaining need. A dispatch cannot target a fully supplied community or use an unavailable route or vehicle. Supply all three communities within the turn limit. End immediately on success or after turn five. Explain what each action achieved, and why the route was available or blocked.

| Community | Need | Route from depot | Distance | Open turns |
| --- | --- | --- | --- | --- |
| Tidehaven | 6 | Boat through the inlet | 12 km | 1, 2, 4, 5 |
| Tidehaven | 6 | Truck on the coast road | 24 km | 3, 4, 5 |
| Tidehaven | 6 | Helicopter from the depot | 10 km | 3, 5 |
| Cedar Ridge | 6 | Truck over the mountain pass | 26 km | 2, 3, 5 |
| Cedar Ridge | 6 | Helicopter above the ridge | 16 km | 3, 5 |
| Reedbank | 8 | Boat along the river | 18 km | 1, 2, 4, 5 |
| Reedbank | 8 | Truck on the floodplain road | 21 km | 3, 4, 5 |
| Reedbank | 8 | Helicopter over the floodplain | 13 km | 3, 5 |

Conditions by turn:

1. **Floodwater and low cloud.** Flooded roads cut off the coast and the floodplain. Ridge crews are inspecting a slide. Low cloud grounds helicopters.
2. **Wind behind the storm.** The mountain road reopens. Coastal and floodplain roads are still flooded. Gusts ground helicopters.
3. **Clear skies, swift current.** Roads reopen and aircraft can fly. A surge through the river and inlet pauses boat travel for the turn.
4. **Rain returns.** Cloud grounds aircraft and a new slide closes the pass. Coastal and floodplain roads stay open. The swift current has subsided.
5. **Clear skies, calm water.** The roads, river and air are open.

Provide a compact forecast with current conditions and a disclosure for upcoming turns. Closed routes explain which condition matters, so the player can manage the two-sortie limits. One possible plan is to boat kits to Tidehaven, use a truck for Cedar Ridge, use the other truck for Reedbank, top up Reedbank by boat, then finish Tidehaven by air. A second plan boats kits to Reedbank and Tidehaven first, trucks to Cedar Ridge and Tidehaven, then finishes Reedbank by air.

## Player flow and states

- The briefing explains the storm, the three supply needs and the five-turn limit. **Start mission** is its primary action. Once playing, show delivered kits out of twenty and the current turn. Select a community and a vehicle, inspect the delivery estimate, and choose **Dispatch supplies**. **Wait one turn** is secondary and explains its cost. Keep focus available and announce each dispatch in a polite live region.
- Retain selected tools only while applicable. Support normal keyboard navigation, visible focus, 44px or greater targets with 48px on phones, no drag requirement, and readable status when color or motion is unavailable. Use no ambient motion. The active route can be emphasized immediately.
- On completion or time expiry, show communities fully supplied, total kits delivered and any unmet need alongside the dispatch log. **Play again** starts a new attempt. Offer an explicit restart during play only with a confirmation or a reversible model. Back and refreshing should retain a saved attempt. Use the existing owner-scoped local-session mechanism with a separate versioned mission key and validated storage. Include useful retry/reload states for storage failure. Gameplay has no external network dependency after loading.

## Design pre-flight and build handoff

New accents, fonts, radii, decorative number labels and generic card grids all count zero. The briefing strip, map/control split and ruled history give three distinct compositions. The locked foreground on surface is 16.64:1, muted on surface is 8.53:1, and the accent remains reserved for selected routes and the primary action. The map uses text equivalents and controls keep the existing focus treatment. Each stage has one primary action. The map geography is meaningful to this mission. Revising the initial design to expose the upcoming forecast made opting to wait a deliberate choice. Critique scores out of four are distinctiveness 3, hierarchy 4, consistency 4, accessibility 3, state coverage 3, copy 3, restraint 4 and motion 4.

Delegate the build to the Next.js engineering agent. Use the installed Next.js guides and existing Radix and shadcn-derived primitives. Implement exactly this spec. Theme the design system with the locked tokens and reuse its components. Verify at least one successful and one time-expired run, blocked dispatches, resume across refresh, accessible desktop and phone layouts, and continued navigation to existing Expeditions and Daily activities. Leave all work local and uncommitted.

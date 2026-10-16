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


Yes—the current globe is already well suited to this. A small 3D plane flying between expedition stops could make “Continue to next stop” feel like an actual journey.

The project already has the main foundations:

- **Wonder coordinates:** Petra, the Taj Mahal, and the other stops already include latitude and longitude.
- **Routes on the globe:** `GlobeRouteLayer` draws curved paths between stops using great-circle geometry.
- **Camera transitions:** `GlobeEngine` already moves the camera toward the active stop over about 700 ms.
- **Expedition state:** the workbench tracks the current stop, answer feedback, and saved progress.

The main addition would be a plane moving along the route, coordinated with the camera and a small travel display.

**The experience I’d propose**

After answering a stop’s question, the player selects **“Fly to the Taj Mahal.”**

1. The globe pulls back slightly to show the departure point and direction of travel.
2. A small plane lifts above Petra and follows an illuminated arc.
3. A compact card above the expedition dock shows the destination, distance remaining, and estimated flight time.
4. The camera gently follows the journey, keeping the globe visible.
5. The plane approaches the destination marker, the camera settles, and the next stop’s story and question appear.

```
This Mermaid diagram doesn't fit the current terminal width.
flowchart LR
    A[Answer and feedback] --> B[Fly to next wonder]
    B --> C[Plane follows globe route]
    C --> D[Arrival and next question]
    C --> E[Skip travel]
    E --> D
```

I’d aim for **6–10 seconds per journey**, with **Skip travel** always available. Longer distances could take slightly longer to animate, within that range.

**Distance and ETA should have two distinct meanings**

The globe animation would compress several hours of travel into seconds. Its display should make that clear.

Using the existing coordinates, **Petra → Taj Mahal is approximately 4,144 km** along a great-circle route. With an illustrative speed assumption of **850 km/h**, that gives about **4 h 53 min** of simulated flying time.

The card could read:

> **Petra → Taj Mahal**  
> 4,144 km · Estimated flight time: 4 h 53 min  
> Journey animation: 8 seconds  
> **Skip travel**

During flight, distance remaining and simulated flight time remaining could decrease together. Label this as an **illustrative direct flight estimate**: these are landmark coordinates, and the calculation does not include airports, connections, weather, or actual flight schedules. The raised visual arc should not inflate the geographic distance calculation.

**How it would fit into the existing renderer**

I’d add a dedicated `GlobeFlightLayer` alongside the existing route layer, inside the globe’s `earthGroup`. That keeps the plane aligned with the Earth’s existing rotation and coordinate system.

The flight layer would:

- Reuse the route’s great-circle calculation.
- Add a modest height curve for departure, cruising, and arrival.
- Turn the plane’s nose along its direction of travel, with its underside facing Earth.
- Reveal a short trail behind it.
- Keep the plane large enough to recognize at globe scale.

A small stylized plane built from simple geometry would be a good first version. A more detailed `.glb` model could follow; Three.js supports loading those through [GLTFLoader (https://threejs.org/docs/pages/GLTFLoader.html)](<https://threejs.org/docs/pages/GLTFLoader.html>), and its [quaternion tools (https://threejs.org/docs/pages/Quaternion.html)](<https://threejs.org/docs/pages/Quaternion.html>) support the orientation changes.

Plane movement should run inside the globe’s **existing render loop**. React would only receive occasional travel-display updates, avoiding a component rerender on every animation frame.

**The most important integration detail**

Currently, changing the active stop immediately starts the camera transition. Flight needs to coordinate that transition rather than compete with it.

I’d introduce temporary presentation states:

`departing → flying → arriving → idle`

These would sit alongside the existing saved expedition progress. The next checkpoint should be saved before departure; reloading halfway through a flight should reopen the next stop safely. Skipping or replaying travel should never change answers, points, or stamps.

Dragging the globe could release camera follow while the plane continues flying, with a **Follow plane** button to reattach. Reduced-motion mode would show the route and travel details, then move directly to the destination. The current scheduler also suspends rendering when the tab is hidden, so the flight clock should pause with it.

**A practical rollout**

1. **First version:** one stylized plane, curved flight path, distance, estimated time, gentle camera movement, and skip.
2. **Polish:** departure/arrival effects, a fading trail, follow-camera toggle, and cumulative expedition distance.
3. **Optional expansion:** replay completed journeys or watch a full expedition fly-through.

I’d start with the Wonders expedition, while making the flight layer reusable for other packs. The main work is coordinating camera movement and expedition transitions—the project already has the globe, coordinates, and route geometry needed.
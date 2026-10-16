import { expect, it, vi } from "vitest";
import { Vector3 } from "three";
import {
  FlightClock,
  flightStatistics,
  GlobeFlightLayer,
} from "./globe-flight-layer";
import {
  createFlightPilot,
  greatCircleDistanceKm,
} from "../expeditions/flight-pilot";
import wonders from "../expeditions/content/wonders-of-the-world";
import { routePosition } from "./globe-route-layer";

const resources = { geometries: 8, textures: 3, drawCalls: 10 };
it("supports every Wonders leg, excludes other packs and uses surface distance", () => {
  const distances = wonders.stops.slice(1).map((_, i) => {
    const from = wonders.stops[i],
      to = wonders.stops[i + 1];
    return greatCircleDistanceKm(
      { id: from.id, title: from.title, ...from.camera },
      { id: to.id, title: to.title, ...to.camera },
    );
  });
  expect(distances.indexOf(Math.max(...distances))).toBe(3);
  expect(createFlightPilot(wonders, 3)?.distanceKm).toBeCloseTo(12326, 0);
  for (let index = 0; index < wonders.stops.length - 1; index++) {
    const command = createFlightPilot(wonders, index)!;
    expect(command.to.id).toBe(wonders.stops[index + 1].id);
    const layer = new GlobeFlightLayer(command, resources);
    layer.update(0);
    layer.update(command.durationMs);
    expect(
      layer.plane.position
        .clone()
        .normalize()
        .dot(
          routePosition(command.to.latitude, command.to.longitude).normalize(),
        ),
    ).toBeCloseTo(1, 8);
    layer.dispose();
  }
  for (const index of [-1, 0.5, wonders.stops.length - 1, 99]) {
    expect(createFlightPilot(wonders, index)).toBeNull();
  }
  expect(createFlightPilot({ ...wonders, id: "another-pack" }, 3)).toBeNull();
});
it("pauses visible flight time and excludes hidden-tab intervals", () => {
  const clock = new FlightClock(6000);
  expect(clock.tick(100)).toBe(0);
  expect(clock.tick(1100)).toBeCloseTo(1 / 6);
  clock.pause();
  expect(clock.tick(50100)).toBeCloseTo(1 / 6);
  expect(clock.tick(55100)).toBe(1);
  expect(clock.intervals).toEqual([1000, 5000]);
});
it("orients the plane forward and outward, reaches destination and releases GPU resources once", () => {
  const command = createFlightPilot(wonders, 3)!;
  const layer = new GlobeFlightLayer(command, resources);
  const original = layer.plane.position.clone();
  layer.update(0);
  layer.update(command.durationMs / 2);
  expect(layer.plane.position.length()).toBeGreaterThan(original.length());
  const up = new Vector3(0, 1, 0).applyQuaternion(layer.plane.quaternion);
  expect(up.dot(layer.plane.position.clone().normalize())).toBeGreaterThan(
    0.99,
  );
  expect(layer.update(command.durationMs)).toBe(1);
  const targetLat =
    (Math.asin(layer.plane.position.clone().normalize().y) * 180) / Math.PI;
  expect(targetLat).toBeCloseTo(command.to.latitude);
  const tracked = new Set<{ dispose: () => void }>();
  layer.group.traverse((node) => {
    const object = node as unknown as {
      geometry?: { dispose: () => void };
      material?: { dispose: () => void };
    };
    if (object.geometry) tracked.add(object.geometry);
    if (object.material) tracked.add(object.material);
  });
  const spies = [...tracked].map((resource) => vi.spyOn(resource, "dispose"));
  layer.recordFrame(2, { ...resources, geometries: 12 });
  layer.dispose();
  layer.dispose();
  spies.forEach((spy) => expect(spy).toHaveBeenCalledOnce());
  expect(layer.group.children).toHaveLength(0);
  expect(layer.report("arrived", resources).during.geometries).toBe(12);
  expect(layer.report("arrived", resources).after.geometries).toBe(8);
});
it("reports bounded samples without timing assertions", () => {
  const clock = new FlightClock(10000);
  for (let i = 0; i < 3000; i++) clock.tick(i);
  expect(clock.intervals).toHaveLength(2000);
  expect(flightStatistics([])).toEqual({ median: 0, p95: 0, worst: 0 });
  expect(flightStatistics([1, 2, 3, 4, 100]).p95).toBe(100);
});

import { Line, Mesh, Raycaster, Vector3, type Group } from "three";
import { expect, it, vi } from "vitest";
import type { GlobeRouteCommand } from "./globe-engine.types";
import { GlobeRouteLayer, routeArc, routePosition } from "./globe-route-layer";

function route(count: number): GlobeRouteCommand {
  const stops = Array.from({ length: count }, (_, i) => ({
    id: String(i),
    latitude: i * 10,
    longitude: i * 20,
  }));
  return {
    scope: "device:run",
    stops,
    legs: stops
      .slice(1)
      .map((stop, i) => ({ fromId: stops[i].id, toId: stop.id })),
    currentStopId: stops.at(-1)?.id ?? null,
    progress: { current: Math.max(1, count), total: 7 },
  };
}
function resources(group: Group) {
  const found = new Set<{ dispose(): void }>();
  group.traverse((child) => {
    if (
      child instanceof Mesh ||
      child instanceof Line ||
      child.type === "LineSegments"
    ) {
      const object = child as Mesh;
      found.add(object.geometry);
      for (const material of Array.isArray(object.material)
        ? object.material
        : [object.material])
        found.add(material);
    }
  });
  return [...found];
}

it("renders complete one- and two-place game scenes without invented progress", () => {
  const layer = new GlobeRouteLayer();
  for (const count of [1, 2]) {
    layer.setRoute({
      ...route(count),
      progress: { current: count, total: count },
    });
    expect(layer.stopCount).toBe(count);
    expect(layer.legCount).toBe(count - 1);
  }
  layer.setRoute({ ...route(1), progress: { current: 0, total: 0 } });
  expect(layer.stopCount).toBe(0);
  layer.dispose();
});

it("keeps short date-line, identical, antipodal and nearly antipodal arcs finite and above Earth", () => {
  expect(routePosition(0, 0).x).toBeCloseTo(2.035);
  expect(routePosition(90, 0).y).toBeCloseTo(2.035);
  expect(routePosition(0, 90).z).toBeCloseTo(-2.035);
  const start = new Vector3(1, 0, 0);
  for (const end of [
    start,
    new Vector3(-1, 0, 0),
    new Vector3(-1, 1e-9, 1e-8).normalize(),
  ]) {
    const points = routeArc(start, end, 24);
    expect(points).toHaveLength(25);
    for (const [i, point] of points.entries()) {
      expect(point.toArray().every(Number.isFinite)).toBe(true);
      expect(point.length()).toBeCloseTo(2.035);
      if (i)
        expect(
          point
            .clone()
            .add(points[i - 1])
            .multiplyScalar(0.5)
            .length(),
        ).toBeGreaterThan(2);
    }
    expect(points.at(-1)!.clone().normalize().distanceTo(end)).toBeLessThan(
      1e-10,
    );
  }
  for (const point of routeArc(routePosition(0, 179), routePosition(0, -179)))
    expect(
      Math.abs((Math.atan2(-point.z, point.x) * 180) / Math.PI),
    ).toBeGreaterThanOrEqual(179 - 1e-8);
});

it("draws only explicit authorized markers and legs, with a revealed current locator", () => {
  const layer = new GlobeRouteLayer();
  for (const count of [0, 1, 2, 7]) {
    layer.setRoute(route(count));
    expect(layer.stopCount).toBe(count);
    expect(layer.legCount).toBe(Math.max(0, count - 1));
  }
  const answering = {
    ...route(2),
    currentStopId: null,
    progress: { current: 3, total: 7 },
  };
  layer.setRoute(answering);
  expect(layer.group.children.some((child) => child.type === "Group")).toBe(
    false,
  );
  expect(new Raycaster().intersectObject(layer.group, true)).toEqual([]);
  layer.dispose();
});

it("metadata delivery is idempotent, replacement disposes once, and teardown cannot be revived", () => {
  const layer = new GlobeRouteLayer();
  const command = route(2);
  layer.setRoute(command);
  const children = [...layer.group.children];
  const spies = resources(layer.group).map((resource) =>
    vi.spyOn(resource, "dispose"),
  );
  layer.setRoute({
    ...structuredClone(command),
    progress: { current: 3, total: 7 },
    flightId: "authorized-flight",
  });
  expect(layer.group.children).toEqual(children);
  spies.forEach((spy) => expect(spy).not.toHaveBeenCalled());
  layer.setRoute({ ...command, scope: "new-owner" });
  spies.forEach((spy) => expect(spy).toHaveBeenCalledOnce());
  const last = resources(layer.group).map((resource) =>
    vi.spyOn(resource, "dispose"),
  );
  layer.dispose();
  layer.dispose();
  layer.setRoute(command);
  last.forEach((spy) => expect(spy).toHaveBeenCalledOnce());
  expect(layer.stopCount).toBe(0);
});

it("invalid coordinates, unknown endpoints and duplicate IDs cannot leave a stale path", () => {
  const layer = new GlobeRouteLayer();
  const command = route(2);
  for (const invalid of [
    { ...command, stops: [{ ...command.stops[0], latitude: NaN }] },
    { ...command, legs: [{ fromId: "0", toId: "future" }] },
    { ...command, currentStopId: "future" },
    { ...command, stops: [command.stops[0], command.stops[0]] },
  ]) {
    layer.setRoute(command);
    layer.setRoute(invalid);
    expect(layer.stopCount).toBe(0);
    expect(layer.group.children).toHaveLength(0);
  }
  layer.dispose();
});

it("temporarily suppresses coincident aircraft legs in either direction without reallocating", () => {
  const layer = new GlobeRouteLayer();
  const command = route(3);
  layer.setRoute(command);
  const spies = resources(layer.group).map((resource) =>
    vi.spyOn(resource, "dispose"),
  );
  layer.setFlight(command.stops[0], command.stops[1]);
  expect(layer.legCount).toBe(1);
  layer.setFlight(command.stops[1], command.stops[0]);
  expect(layer.legCount).toBe(1);
  layer.setFlight(null);
  expect(layer.legCount).toBe(2);
  spies.forEach((spy) => expect(spy).not.toHaveBeenCalled());
  layer.dispose();
});

it("uses fewer static arc samples on low tier and remains bounded over repeated replays", () => {
  for (const tier of ["low", "high"] as const) {
    const layer = new GlobeRouteLayer(tier);
    for (let cycle = 0; cycle < 10; cycle++) {
      layer.setRoute(route(3));
      const arc = layer.group.children.find(
        (child) => child.type === "Line",
      ) as Line;
      expect(arc.geometry.getAttribute("position").count).toBe(
        tier === "low" ? 25 : 49,
      );
      const spies = resources(layer.group).map((resource) =>
        vi.spyOn(resource, "dispose"),
      );
      layer.setRoute(route(0));
      spies.forEach((spy) => expect(spy).toHaveBeenCalledOnce());
    }
    layer.dispose();
  }
});

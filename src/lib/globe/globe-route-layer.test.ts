import { Vector3 } from "three";
import { expect, it, vi } from "vitest";
import { GlobeRouteLayer, routeArc, routePosition } from "./globe-route-layer";

it("uses the globe geographic axes and a bounded great-circle arc", () => {
  expect(routePosition(0, 0).x).toBeCloseTo(2.035);
  expect(routePosition(90, 0).y).toBeCloseTo(2.035);
  expect(routePosition(0, 90).z).toBeCloseTo(-2.035);
  for (const target of [
    new Vector3(-1, 0, 0),
    new Vector3(1, 0, 0),
    new Vector3(0, 0, 1),
  ]) {
    const arc = routeArc(new Vector3(1, 0, 0), target);
    expect(arc).toHaveLength(49);
    for (const point of arc) expect(point.length()).toBeCloseTo(2.035);
    expect(arc.at(-1)!.clone().normalize().distanceTo(target)).toBeLessThan(
      1e-6,
    );
  }
});
it("replaces and disposes all route GPU resources without retaining old layers", () => {
  const layer = new GlobeRouteLayer();
  const route = {
    activeIndex: 1,
    stops: [0, 1, 2].map((index) => ({
      id: String(index),
      countryId: "USA",
      latitude: index * 20,
      longitude: index * 40,
    })),
  };
  layer.setRoute(route);
  expect(layer.group.children).toHaveLength(5);
  const children = [...layer.group.children] as unknown as {
    geometry: { dispose: () => void };
    material: { dispose: () => void };
  }[];
  const geometries = [...new Set(children.map((child) => child.geometry))];
  const materials = children.map((child) => child.material);
  const disposeSpies = [...geometries, ...materials].map((resource) =>
    vi.spyOn(resource, "dispose"),
  );
  layer.setRoute({ ...route, activeIndex: 2 });
  expect(layer.group.children).toHaveLength(5);
  for (const spy of disposeSpies) expect(spy).toHaveBeenCalledOnce();
  layer.dispose();
  expect(layer.group.children).toHaveLength(0);
  layer.dispose();
});
it("invalid or cleared route commands cannot leave a stale route", () => {
  const layer = new GlobeRouteLayer();
  layer.setRoute({
    activeIndex: 0,
    stops: [0, 1, 2].map((index) => ({
      id: String(index),
      countryId: "USA",
      latitude: 100,
      longitude: 0,
    })),
  });
  expect(layer.group.children).toHaveLength(0);
  layer.setRoute(null);
  expect(layer.group.children).toHaveLength(0);
});
it("question-first routes cannot mark or draw paths to unanswered stops", () => {
  const layer = new GlobeRouteLayer();
  const stops = [0, 1, 2].map((i) => ({
    id: String(i),
    countryId: "USA",
    latitude: i * 10,
    longitude: i * 20,
  }));
  for (let count = 0; count <= 3; count++) {
    layer.setRoute({ stops, activeIndex: 1, revealedCount: count });
    expect(layer.group.children).toHaveLength(Math.max(0, count * 2 - 1));
  }
  layer.dispose();
});
it("supports repeated preview, travel, and exit without retaining resources", () => {
  const layer = new GlobeRouteLayer();
  const stops = [0, 1, 2].map((index) => ({
    id: String(index),
    countryId: "USA",
    latitude: index * 15,
    longitude: index * 40,
  }));
  for (let cycle = 0; cycle < 20; cycle++) {
    layer.setRoute({ stops, activeIndex: -1 });
    expect(layer.group.children).toHaveLength(5);
    const resources = new Set<{ dispose: () => void }>();
    layer.group.children.forEach((child) => {
      const renderable = child as unknown as {
        geometry: { dispose: () => void };
        material: { dispose: () => void };
      };
      resources.add(renderable.geometry);
      resources.add(renderable.material);
    });
    const disposals = [...resources].map((resource) =>
      vi.spyOn(resource, "dispose"),
    );
    layer.setRoute({ stops, activeIndex: 1 });
    disposals.forEach((spy) => expect(spy).toHaveBeenCalledOnce());
    layer.setRoute(null);
    expect(layer.group.children).toHaveLength(0);
  }
  layer.dispose();
});

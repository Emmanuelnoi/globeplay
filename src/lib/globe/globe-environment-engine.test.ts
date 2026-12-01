import { Group, PerspectiveCamera } from "three";
import { expect, it, vi } from "vitest";
import { GlobeEngine } from "./globe-engine";
import { GlobeEnvironmentLayer } from "./globe-environment-layer";
it("omits failed scenery without disabling the engine and honors Off through recovery-style replay", () => {
  const status = vi.fn(),
    render = vi.fn();
  const camera = new PerspectiveCamera();
  camera.position.set(6, 0, 0);
  const group = new Group();
  const engine = Object.assign(Object.create(GlobeEngine.prototype), {
    disposed: false,
    earthGroup: group,
    capabilities: { tier: "balanced" },
    sceneryLandmarks: [],
    environmentLayer: null,
    camera,
    controls: { minDistance: 3 },
    renderer: null,
    options: { onSceneryStatus: status },
    requestRender: render,
  }) as GlobeEngine;
  vi.spyOn(
    GlobeEnvironmentLayer.prototype,
    "initialize",
  ).mockImplementationOnce(() => {
    throw new Error("geometry failure");
  });
  engine.setScenery({ preference: "auto", visible: true });
  expect(status).toHaveBeenLastCalledWith("unavailable", "balanced");
  expect(group.children).toHaveLength(0);
  for (let cycle = 0; cycle < 3; cycle++) {
    engine.setScenery({ preference: "auto", visible: true });
    expect(group.children).toHaveLength(1);
    engine.setScenery({ preference: "auto", visible: true });
    expect(group.children).toHaveLength(1);
    engine.setScenery({ preference: "off", visible: true });
    expect(group.children).toHaveLength(0);
    engine.setScenery({ preference: "off", visible: false });
    expect(group.children).toHaveLength(0);
  }
  engine.setScenery({ preference: "auto", visible: false });
  expect(group.children).toHaveLength(0);
  expect(status).toHaveBeenLastCalledWith("ready", "balanced");
  expect(render).toHaveBeenCalled();
  vi.restoreAllMocks();
});

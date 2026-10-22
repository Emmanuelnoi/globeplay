import { Box3, Mesh, Vector3, PerspectiveCamera } from "three";
import { expect, it, vi } from "vitest";
import { GlobeLandmarkLayer } from "./globe-landmark-layer";
import { createLandmarkModel } from "./globe-landmark-model";
import * as models from "./globe-landmark-model";
import {
  LANDMARK_KINDS,
  type GlobeLandmarkCommand,
} from "./globe-landmark.types";

const command: GlobeLandmarkCommand = {
  scope: "device:run-1",
  landmarks: LANDMARK_KINDS.map((kind, i) => ({
    id: kind,
    kind,
    latitude: -60 + i * 20,
    longitude: -120 + i * 40,
  })),
};

it("only selects front-side, visible models and uses bounded touch tolerance", () => {
  const layer = new GlobeLandmarkLayer("high", true);
  const camera = new PerspectiveCamera(42, 4 / 3, 0.1, 100);
  camera.position.set(6, 0, 0);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();
  const rect = { left: 0, top: 0, width: 800, height: 600 };
  layer.setLandmarks(
    {
      scope: "discovery",
      landmarks: [
        { id: "petra", kind: "petra", latitude: 0, longitude: 0 },
        { id: "taj", kind: "taj", latitude: 0, longitude: 180 },
      ],
    },
    0,
  );
  expect(layer.hitTest(camera, rect, 400, 300, 6)).toBe("petra");
  const front = layer.group.children[0];
  const box = new Box3().setFromObject(front);
  let right = 0;
  for (const x of [box.min.x, box.max.x])
    for (const y of [box.min.y, box.max.y])
      for (const z of [box.min.z, box.max.z])
        right = Math.max(
          right,
          (new Vector3(x, y, z).project(camera).x + 1) * 400,
        );
  expect(layer.hitTest(camera, rect, right + 12, 300, 6)).toBeNull();
  expect(layer.hitTest(camera, rect, right + 12, 300, 18)).toBe("petra");
  front.visible = false;
  expect(layer.hitTest(camera, rect, 400, 300, 18)).toBeNull();
  layer.setLandmarks(null, 0);
  expect(layer.hitTest(camera, rect, 400, 300, 18)).toBeNull();
  layer.dispose();
});

it("keeps a disposable static locator if a miniature cannot be built", () => {
  const build = vi
    .spyOn(models, "createLandmarkModel")
    .mockImplementationOnce(() => {
      throw new Error("Model unavailable");
    });
  const layer = new GlobeLandmarkLayer("low", false);
  try {
    layer.setLandmarks(
      {
        ...command,
        landmarks: command.landmarks.slice(0, 1),
        reveal: { id: "petra", at: 0 },
      },
      0,
    );
    expect(layer.group.children).toHaveLength(1);
    expect(layer.group.children[0].children).toHaveLength(1);
    expect(layer.revealing).toBe(false);
    const disposals = resources(layer.group).map((resource) =>
      vi.spyOn(resource, "dispose"),
    );
    layer.dispose();
    disposals.forEach((dispose) => expect(dispose).toHaveBeenCalledOnce());
  } finally {
    build.mockRestore();
    layer.dispose();
  }
});

function resources(group: import("three").Group) {
  const found = new Set<{ dispose(): void }>();
  group.traverse((child) => {
    if (child instanceof Mesh) {
      found.add(child.geometry);
      for (const material of Array.isArray(child.material)
        ? child.material
        : [child.material])
        found.add(material);
    }
  });
  return [...found];
}

it("builds seven distinct, bounded silhouettes in both capability tiers with finite radial placement", () => {
  for (const tier of ["low", "high"] as const) {
    const silhouettes = new Set<string>();
    for (const kind of LANDMARK_KINDS) {
      const model = createLandmarkModel(kind, tier === "low");
      const size = new Box3().setFromObject(model.group).getSize(new Vector3());
      expect(
        size
          .toArray()
          .every((value) => Number.isFinite(value) && value > 0 && value < 2),
      ).toBe(true);
      silhouettes.add(
        size
          .toArray()
          .map((value) => value.toFixed(3))
          .join(","),
      );
      const disposals = resources(model.group).map((resource) =>
        vi.spyOn(resource, "dispose"),
      );
      model.dispose();
      model.dispose();
      disposals.forEach((dispose) => expect(dispose).toHaveBeenCalledOnce());
    }
    expect(silhouettes.size).toBe(7);
    const layer = new GlobeLandmarkLayer(tier, false);
    layer.setLandmarks(command, 0);
    expect(layer.group.children).toHaveLength(7);
    for (const child of layer.group.children) {
      expect(child.position.length()).toBeCloseTo(2.008);
      expect(
        new Vector3(0, 1, 0)
          .applyQuaternion(child.quaternion)
          .dot(child.position.clone().normalize()),
      ).toBeCloseTo(1);
    }
    layer.dispose();
  }
});

it("repeated delivery is idempotent, scope changes dispose once, and empty/invalid commands remove stale objects", () => {
  const layer = new GlobeLandmarkLayer("high", false);
  layer.setLandmarks(command, 0);
  const children = [...layer.group.children];
  const disposals = resources(layer.group).map((resource) =>
    vi.spyOn(resource, "dispose"),
  );
  layer.setLandmarks(structuredClone(command), 0);
  expect(layer.group.children).toEqual(children);
  disposals.forEach((dispose) => expect(dispose).not.toHaveBeenCalled());
  layer.setLandmarks({ ...command, scope: "new-owner" }, 0);
  disposals.forEach((dispose) => expect(dispose).toHaveBeenCalledOnce());
  layer.setLandmarks(
    { ...command, landmarks: [{ ...command.landmarks[0], latitude: NaN }] },
    0,
  );
  expect(layer.group.children).toHaveLength(0);
  layer.setLandmarks(
    { ...command, landmarks: [...command.landmarks, command.landmarks[0]] },
    0,
  );
  expect(layer.group.children).toHaveLength(0);
  layer.setLandmarks(command, 0);
  const last = resources(layer.group).map((resource) =>
    vi.spyOn(resource, "dispose"),
  );
  layer.dispose();
  layer.dispose();
  last.forEach((dispose) => expect(dispose).toHaveBeenCalledOnce());
});

it("reveals once for 180ms, settles exactly, and never replays repeated/restored/reduced/hidden commands", () => {
  const one = {
    ...command,
    landmarks: command.landmarks.slice(0, 1),
    reveal: { id: "petra", at: 100 },
  };
  const layer = new GlobeLandmarkLayer("high", false);
  layer.setLandmarks(one, 100);
  expect(layer.revealing).toBe(true);
  expect(layer.update(190)).toBe(true);
  expect(layer.update(280)).toBe(false);
  expect(layer.group.children[0].scale.x).toBeCloseTo(0.15);
  layer.setLandmarks(one, 300);
  expect(layer.revealing).toBe(false);
  for (const [reduced, hidden, at] of [
    [true, false, 100],
    [false, true, 100],
    [false, false, 500],
  ] as const) {
    const staticLayer = new GlobeLandmarkLayer("low", reduced);
    staticLayer.setLandmarks(one, at, hidden);
    expect(staticLayer.revealing).toBe(false);
    staticLayer.dispose();
  }
  layer.setLandmarks({ ...one, scope: "restored", reveal: undefined }, 100);
  expect(layer.revealing).toBe(false);
  layer.setLandmarks({ ...one, scope: "another" }, 100);
  layer.finishReveal();
  expect(layer.revealing).toBe(false);
  expect(layer.group.children[0].scale.x).toBeCloseTo(0.15);
  layer.dispose();
});

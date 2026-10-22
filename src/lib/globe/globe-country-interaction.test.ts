import { afterEach, describe, expect, it, vi } from "vitest";
import {
  Group,
  LineSegments,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  Quaternion,
  SphereGeometry,
  Vector3,
} from "three";
import {
  GlobeCountryInteraction,
  countryPosition,
} from "./globe-country-interaction";
import { GlobeResourceRegistry } from "./globe-resource-registry";

const cleanup: Array<() => void> = [];
afterEach(() => cleanup.splice(0).forEach((dispose) => dispose()));

function fixture(
  onBeforeSelect?: (x: number, y: number, coarse: boolean) => boolean,
) {
  const canvas = document.createElement("canvas");
  vi.spyOn(canvas, "getBoundingClientRect").mockReturnValue({
    left: 0,
    top: 0,
    width: 400,
    height: 400,
  } as DOMRect);
  const camera = new PerspectiveCamera(42, 1, 0.1, 100);
  camera.position.set(0, 0, 6);
  camera.lookAt(0, 0, 0);
  const resources = new GlobeResourceRegistry();
  const earth = new Mesh(
    resources.track(new SphereGeometry(2, 32, 16)),
    resources.track(new MeshBasicMaterial()),
  );
  const group = new Group();
  group.add(earth);
  const onSelect = vi.fn();
  const onHover = vi.fn();
  const interaction = new GlobeCountryInteraction({
    canvas,
    camera,
    earth,
    group,
    resources,
    invalidate: vi.fn(),
    onSelect,
    onHover,
    onBeforeSelect,
  });
  interaction.setGeometry([
    {
      name: "United States",
      polygons: [
        [
          [
            [-100, -10],
            [-80, -10],
            [-80, 10],
            [-100, 10],
            [-100, -10],
          ],
        ],
      ],
    },
  ]);
  cleanup.push(() => resources.dispose());
  function pointer(type: string, x = 200, y = 200, id = 1) {
    canvas.dispatchEvent(
      Object.assign(
        new MouseEvent(type, { clientX: x, clientY: y, button: 0 }),
        { pointerId: id, pointerType: "touch" },
      ),
    );
  }
  return { interaction, canvas, onSelect, onHover, pointer, group, camera };
}

describe("globe interaction", () => {
  it("gives visible discoveries first refusal, preserving country taps on empty hits and ignoring drags", () => {
    const before = vi.fn().mockReturnValueOnce(true).mockReturnValue(false);
    const { pointer, onSelect } = fixture(before);
    pointer("pointerdown");
    pointer("pointerup");
    expect(before).toHaveBeenCalledWith(200, 200, true);
    expect(onSelect).not.toHaveBeenCalled();
    pointer("pointerdown");
    pointer("pointerup");
    expect(onSelect).toHaveBeenLastCalledWith("USA");
    pointer("pointerdown");
    pointer("pointermove", 230, 200);
    pointer("pointerup", 230, 200);
    expect(before).toHaveBeenCalledTimes(2);
  });
  it("raycasts a tap into canonical country identity and clears an ocean tap", () => {
    const { pointer, onSelect } = fixture();
    pointer("pointerdown");
    pointer("pointerup");
    expect(onSelect).toHaveBeenLastCalledWith("USA");
    pointer("pointerdown", 0, 0);
    pointer("pointerup", 0, 0);
    expect(onSelect).toHaveBeenLastCalledWith(null);
  });
  it("does not mistake rotation, cancellation, or pinch gestures for country selection", () => {
    const { pointer, onSelect } = fixture();
    pointer("pointerdown");
    pointer("pointermove", 220, 200);
    pointer("pointerup", 200, 200);
    pointer("pointerdown");
    pointer("pointercancel");
    pointer("pointerup");
    pointer("pointerdown");
    pointer("pointerdown", 210, 200, 2);
    pointer("pointerup", 210, 200, 2);
    pointer("pointerup");
    expect(onSelect).not.toHaveBeenCalled();
  });
  it("disables picking outside explore and reuses outline geometry on selection changes", () => {
    const { interaction, pointer, onSelect, group, canvas } = fixture();
    const children = [...group.children];
    interaction.setEnabled(false);
    pointer("pointerdown");
    pointer("pointerup");
    expect(onSelect).not.toHaveBeenCalled();
    for (let i = 0; i < 20; i++) {
      interaction.setComparedCountries(["USA", "FRA", "USA", "invalid"]);
      interaction.setComparedCountries([]);
      interaction.setSelectedCountry("USA");
      interaction.setSelectedCountry(null);
    }
    expect(group.children).toEqual(children);
    expect(canvas.dataset.selectedCountry).toBe("");
    interaction.setSelectedCountry("USA");
    expect(canvas.dataset.selectedCountry).toBe("USA");
    interaction.setComparedCountries(["USA", "FRA", "USA", "invalid"]);
    expect(canvas.dataset.comparedCountries).toBe("USA,FRA");
    expect(canvas.dataset.selectedMarkerShape).toBe("locator");
    expect(canvas.dataset.comparisonMarkerShape).toBe("dot");
    const locator = group.getObjectByName("globe-selected-locator") as Mesh;
    expect(locator.visible).toBe(true);
    group.rotation.y = -1.94;
    group.updateMatrixWorld(true);
    const worldNormal = new Vector3(0, 0, 1)
      .applyQuaternion(locator.getWorldQuaternion(new Quaternion()))
      .normalize();
    const radial = locator.getWorldPosition(new Vector3()).normalize();
    expect(worldNormal.dot(radial)).toBeCloseTo(1, 5);
    const comparedOutline = group.getObjectByName(
      "globe-compared-outline",
    ) as LineSegments;
    expect(
      group.children.filter(
        (child) =>
          child.name.startsWith("globe-comparison-dot") && child.visible,
      ),
    ).toHaveLength(2);
    const selectedComparisonDot = group.getObjectByName(
      "globe-comparison-dot-0",
    ) as Mesh;
    expect(selectedComparisonDot.visible).toBe(true);
    expect(
      selectedComparisonDot.position.distanceTo(locator.position),
    ).toBeLessThan(0.01);
    expect(comparedOutline.geometry.drawRange.count).toBe(0);
    interaction.setSelectedCountry(null);
    expect(
      group.children.filter(
        (child) =>
          child.name.startsWith("globe-comparison-dot") && child.visible,
      ),
    ).toHaveLength(2);
    expect(comparedOutline.geometry.drawRange.count).toBeGreaterThan(0);
  });
  it("uses the same spherical orientation as the country boundary layer", () => {
    expect(countryPosition(0, 0).toArray()).toEqual([2, 0, -0]);
    expect(countryPosition(0, -90).z).toBeCloseTo(2);
    expect(countryPosition(90, 0).y).toBeCloseTo(2);
  });
});

it("keeps the selected locator small at both near and far zoom distances", () => {
  const { interaction, canvas, group, camera } = fixture();
  Object.defineProperty(canvas, "clientHeight", { value: 400 });
  interaction.setSelectedCountry("DJI");
  const marker = group.getObjectByName("globe-selected-locator")!;
  for (const distance of [3, 8]) {
    camera.position.copy(marker.position).normalize().multiplyScalar(distance);
    camera.lookAt(0, 0, 0);
    interaction.updateMarkerScale();
    group.updateMatrixWorld(true);
    const left = marker.localToWorld(new Vector3(-0.052, 0, 0)).project(camera);
    const right = marker.localToWorld(new Vector3(0.052, 0, 0)).project(camera);
    expect(Math.hypot(right.x - left.x, right.y - left.y) * 200).toBeCloseTo(
      14,
      1,
    );
  }
});

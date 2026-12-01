import { describe, expect, it, vi } from "vitest";
import {
  Group,
  Line,
  Mesh,
  PerspectiveCamera,
  Raycaster,
  Vector3,
  type BufferGeometry,
  type Material,
} from "three";
import { GlobeGeographyLayer } from "./globe-geography-layer";
import { loadGeographyLayer } from "@/lib/geography/loader";
import { GEOGRAPHY_LAYER_IDS } from "@/lib/geography/contracts";

describe("static geography overlay lifecycle", () => {
  it("uses lifted non-pickable geometry, retains unchanged layers and disposes every owned resource once", async () => {
    const data = await Promise.all(GEOGRAPHY_LAYER_IDS.map(loadGeographyLayer));
    const host = document.createElement("div");
    const layer = new GlobeGeographyLayer("low", host);
    new Group().add(layer.group);
    layer.setLayers(data);
    const children = [...layer.group.children];
    const resources = new Set<BufferGeometry | Material>();
    layer.group.traverse((object) => {
      if (object instanceof Line || object instanceof Mesh) {
        resources.add(object.geometry);
        for (const material of Array.isArray(object.material)
          ? object.material
          : [object.material]) {
          expect(material.depthTest).toBe(true);
          expect(material.depthWrite).toBe(false);
          resources.add(material);
        }
        const positions = object.geometry.getAttribute("position");
        for (let i = 0; i < positions.count; i++)
          expect(
            new Vector3().fromBufferAttribute(positions, i).length(),
          ).toBeGreaterThan(2);
      }
    });
    const disposals = [...resources].map((resource) =>
      vi.spyOn(resource, "dispose"),
    );
    layer.setLayers(data);
    expect(layer.group.children).toEqual(children);
    const rays = new Raycaster(new Vector3(6, 0, 0), new Vector3(-1, 0, 0));
    expect(rays.intersectObject(layer.group, true)).toEqual([]);
    expect(host.children.length).toBeLessThanOrEqual(22);
    layer.setLayers([]);
    expect(host.children).toHaveLength(0);
    expect(layer.group.children).toHaveLength(0);
    layer.dispose();
    layer.dispose();
    expect(disposals.every((spy) => spy.mock.calls.length === 1)).toBe(true);
    layer.setLayers(data);
    expect(layer.group.children).toHaveLength(0);
  });
  it("hides far-side and overlapping labels and releases DOM nodes on disposal", async () => {
    const data = await loadGeographyLayer("equator");
    const host = document.createElement("div");
    const layer = new GlobeGeographyLayer("balanced", host);
    layer.setLayers([
      {
        ...data,
        labels: [
          { text: "Near", at: [0, 0] },
          { text: "Overlap", at: [0, 0] },
          { text: "Far", at: [0, 180] },
        ],
      },
    ]);
    const camera = new PerspectiveCamera(42, 1, 0.1, 100);
    camera.position.set(6, 0, 0);
    camera.lookAt(0, 0, 0);
    layer.updateLabels(camera, 500, 500);
    expect(
      [...host.children]
        .filter((item) => !(item as HTMLElement).hidden)
        .map((item) => item.textContent),
    ).toEqual(["Near"]);
    layer.group.rotation.y = Math.PI;
    layer.updateLabels(camera, 500, 500);
    expect(
      [...host.children]
        .filter((item) => !(item as HTMLElement).hidden)
        .map((item) => item.textContent),
    ).toEqual(["Far"]);
    layer.dispose();
    expect(host.children).toHaveLength(0);
  });
  it("drops invalid data independently", async () => {
    const equator = await loadGeographyLayer("equator");
    const climate = await loadGeographyLayer("climate");
    const layer = new GlobeGeographyLayer();
    layer.setLayers([
      equator,
      { ...climate, bands: [{ south: 90, north: -90, opacity: 0.1 }] },
    ]);
    expect(layer.enabledIds).toEqual(["equator"]);
    layer.dispose();
  });
});

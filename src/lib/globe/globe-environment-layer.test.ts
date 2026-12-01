import { describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { parseCountryGeometry } from "./globe-country-geometry";
import { GlobeCountryIndex } from "./globe-country-index";
import {
  InstancedMesh,
  Mesh,
  Raycaster,
  Vector3,
  type BufferGeometry,
  type Material,
} from "three";
import { GlobeEnvironmentLayer, SCENERY_CAPS } from "./globe-environment-layer";
import { SCENERY_CLOUDS, SCENERY_TERRAIN } from "./globe-environment-data";

describe("static illustrative scenery", () => {
  it("keeps every terrain instance on bundled land polygons", () => {
    const index = new GlobeCountryIndex(
      parseCountryGeometry(
        JSON.parse(readFileSync("public/data/world-50m.topo.json", "utf8")),
      ),
    );
    for (const place of SCENERY_TERRAIN)
      for (let instance = 0; instance < 3; instance++) {
        expect(
          index.findCountry(
            place.longitude + (instance - 1) * 0.9,
            place.latitude + (instance - 1) * 0.65,
          ),
          `${place.region} instance ${instance}`,
        ).not.toBeNull();
      }
  });
  it.each(["low", "balanced", "high"] as const)(
    "obeys exact %s caps, close zoom and non-pickable depth-tested geometry",
    (tier) => {
      const layer = new GlobeEnvironmentLayer(tier);
      layer.initialize();
      expect(layer.atmosphereCount).toBe(tier === "low" ? 0 : 1);
      expect(layer.cloudCount).toBe(SCENERY_CAPS[tier].clouds);
      layer.updateZoom(1.01);
      expect(layer.visibleTerrainCount).toBe(0);
      layer.updateZoom(1);
      expect(layer.visibleTerrainCount).toBe(SCENERY_CAPS[tier].terrain);
      for (const zoom of [NaN, Infinity, 0, -1]) {
        layer.updateZoom(zoom);
        expect(layer.visibleTerrainCount).toBe(0);
      }
      layer.group.traverse((object) => {
        if (object instanceof Mesh) {
          for (const material of Array.isArray(object.material)
            ? object.material
            : [object.material]) {
            expect(material.depthWrite).toBe(false);
            expect(material.depthTest).toBe(true);
          }
        }
      });
      layer.group.updateMatrixWorld(true);
      expect(
        new Raycaster(
          new Vector3(6, 0, 0),
          new Vector3(-1, 0, 0),
        ).intersectObject(layer.group, true),
      ).toEqual([]);
      layer.dispose();
    },
  );
  it("uses deterministic finite placements and leaves clear space around landmarks", () => {
    const a = new GlobeEnvironmentLayer("high"),
      b = new GlobeEnvironmentLayer("high");
    a.initialize();
    b.initialize();
    const matrices = (layer: GlobeEnvironmentLayer) => {
      const values: number[][] = [];
      layer.group.traverse((object) => {
        if (object instanceof InstancedMesh)
          values.push(Array.from(object.instanceMatrix.array));
      });
      return values;
    };
    expect(matrices(a)).toEqual(matrices(b));
    expect(matrices(a).flat().every(Number.isFinite)).toBe(true);
    a.setLandmarkClearSpace([
      ...SCENERY_TERRAIN,
      ...SCENERY_CLOUDS.map(([latitude, longitude]) => ({
        latitude,
        longitude,
      })),
    ]);
    a.updateZoom(0.9);
    expect(a.cloudCount).toBe(0);
    expect(a.visibleTerrainCount).toBe(0);
    a.setLandmarkClearSpace([]);
    a.updateZoom(0.9);
    expect(a.cloudCount).toBe(12);
    expect(a.visibleTerrainCount).toBe(24);
    expect(matrices(a)).toEqual(matrices(b));
    a.dispose();
    b.dispose();
  });
  it("releases shared geometry, materials and instance buffers exactly once", () => {
    for (let cycle = 0; cycle < 3; cycle++) {
      const layer = new GlobeEnvironmentLayer("balanced");
      layer.initialize();
      const owned = new Set<BufferGeometry | Material | InstancedMesh>();
      layer.group.traverse((object) => {
        if (object instanceof InstancedMesh) owned.add(object);
        if (object instanceof Mesh) {
          owned.add(object.geometry);
          for (const material of Array.isArray(object.material)
            ? object.material
            : [object.material])
            owned.add(material);
        }
      });
      const disposal = [...owned].map((resource) =>
        vi.spyOn(resource, "dispose"),
      );
      layer.dispose();
      layer.dispose();
      layer.initialize();
      layer.updateZoom(0.5);
      expect(disposal.every((spy) => spy.mock.calls.length === 1)).toBe(true);
      expect(layer.group.children).toHaveLength(0);
      expect(layer.visibleTerrainCount).toBe(0);
    }
  });
});

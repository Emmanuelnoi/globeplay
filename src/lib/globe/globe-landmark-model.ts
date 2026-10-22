import {
  BoxGeometry,
  BufferGeometry,
  ConeGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  MeshStandardMaterial,
  SphereGeometry,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { LandmarkKind } from "./globe-landmark.types";

/** Local +Y points away from Earth. Two batches, no textures or per-frame work. */
export function createLandmarkModel(kind: LandmarkKind, low: boolean) {
  const group = new Group();
  const parts: BufferGeometry[][] = [[], []];
  const owned: (BufferGeometry | MeshStandardMaterial)[] = [];
  const segments = low ? 6 : 12;
  const add = (
    geometry: BufferGeometry,
    x: number,
    y: number,
    z: number,
    shade = 0,
  ) => {
    parts[shade].push(geometry.translate(x, y, z));
  };
  const box = (
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    shade = 0,
  ) => add(new BoxGeometry(w, h, d), x, y, z, shade);
  const pillar = (
    r: number,
    h: number,
    x: number,
    y: number,
    z: number,
    shade = 0,
  ) => add(new CylinderGeometry(r, r, h, segments), x, y, z, shade);
  const dispose = () => {
    group.clear();
    for (const resource of owned) resource.dispose();
    owned.length = 0;
  };
  try {
    switch (kind) {
      case "petra":
        // Rock slab framing a recessed dark entrance and stepped column facade.
        box(1.55, 1.25, 0.35, 0, 0.63, -0.2, 1);
        box(1.3, 0.12, 0.7, 0, 0.07, 0);
        box(0.3, 0.57, 0.04, 0, 0.42, 0.03, 1);
        for (const x of [-0.48, -0.23, 0.23, 0.48])
          pillar(0.055, 0.7, x, 0.48, 0.2);
        box(1.2, 0.14, 0.45, 0, 0.89, 0.1);
        box(0.85, 0.15, 0.42, 0, 1.03, 0.1);
        box(0.45, 0.14, 0.4, 0, 1.17, 0.1);
        break;
      case "taj":
        box(1.45, 0.12, 1.2, 0, 0.06, 0, 1);
        box(0.75, 0.52, 0.65, 0, 0.38, 0);
        add(
          new SphereGeometry(
            0.4,
            segments,
            low ? 4 : 8,
            0,
            Math.PI * 2,
            0,
            Math.PI / 2,
          ),
          0,
          0.64,
          0,
        );
        add(new ConeGeometry(0.07, 0.2, segments), 0, 1.12, 0);
        for (const x of [-0.6, 0.6])
          for (const z of [-0.47, 0.47]) {
            pillar(0.055, 0.85, x, 0.55, z);
            add(new ConeGeometry(0.09, 0.15, segments), x, 1.05, z);
          }
        break;
      case "wall": {
        const points = [
          [-0.75, -0.3],
          [-0.3, 0.12],
          [0.2, -0.12],
          [0.7, 0.3],
        ];
        for (let i = 0; i < points.length - 1; i++) {
          const [x, z] = points[i];
          const [nx, nz] = points[i + 1];
          const length = Math.hypot(nx - x, nz - z);
          const angle = -Math.atan2(nz - z, nx - x);
          add(
            new BoxGeometry(length + 0.04, 0.38, 0.17).rotateY(angle),
            (x + nx) / 2,
            0.2,
            (z + nz) / 2,
            1,
          );
          for (let j = 0; j < (low ? 3 : 5); j++) {
            const t = j / (low ? 2 : 4);
            box(0.08, 0.1, 0.22, x + (nx - x) * t, 0.43, z + (nz - z) * t);
          }
        }
        for (const [x, z] of [points[0], points[3]]) {
          box(0.33, 0.68, 0.33, x, 0.34, z);
          box(0.4, 0.12, 0.4, x, 0.74, z, 1);
        }
        break;
      }
      case "reef":
        add(
          new CylinderGeometry(0.62, 0.74, 0.12, low ? 5 : 7).scale(1, 1, 0.7),
          0,
          0.07,
          0,
          1,
        );
        for (const x of [-0.43, 0, 0.4]) {
          pillar(0.045, 0.55, x, 0.34, x * 0.3);
          for (const direction of [-1, 1]) {
            add(
              new CylinderGeometry(0.025, 0.035, 0.32, segments).rotateZ(
                direction * 0.7,
              ),
              x - direction * 0.1,
              0.5,
              x * 0.3,
            );
            if (!low) pillar(0.02, 0.18, x - direction * 0.2, 0.65, x * 0.3);
          }
        }
        break;
      case "serengeti":
        add(
          new CylinderGeometry(0.77, 0.83, 0.09, low ? 6 : 9).scale(1, 1, 0.66),
          0,
          0.05,
          0,
          1,
        );
        pillar(0.055, 0.75, 0.08, 0.44, 0);
        for (const side of [-1, 1])
          add(
            new CylinderGeometry(0.025, 0.04, 0.48, segments).rotateZ(
              side * 0.8,
            ),
            0.08 - side * 0.16,
            0.68,
            0,
          );
        add(
          new SphereGeometry(0.7, segments, low ? 4 : 6).scale(1, 0.22, 0.62),
          0,
          0.91,
          0,
        );
        break;
      case "iguazu":
        for (let i = 0; i < (low ? 5 : 9); i++) {
          const a = -1.1 + (i / (low ? 4 : 8)) * 2.2;
          const x = Math.sin(a) * 0.68;
          const z = Math.cos(a) * 0.48;
          box(0.22, 0.67, 0.3, x, 0.34, z, 1);
          box(0.1, 0.65, 0.035, x, 0.34, z + 0.17);
        }
        break;
      case "machu":
        for (let i = 0; i < 3; i++)
          box(1.4 - i * 0.27, 0.13, 1 - i * 0.2, 0, 0.07 + i * 0.13, 0, 1);
        add(
          new ConeGeometry(0.44, 1.25, low ? 4 : 5).scale(0.8, 1, 0.75),
          -0.35,
          0.64,
          -0.28,
          1,
        );
        add(new ConeGeometry(0.3, 0.85, low ? 4 : 5), 0.32, 0.47, -0.3, 1);
        for (const x of [-0.38, 0, 0.34]) {
          box(0.23, 0.2, 0.25, x, 0.46, 0.24);
          add(
            new ConeGeometry(0.19, 0.15, 4).rotateY(Math.PI / 4),
            x,
            0.63,
            0.24,
          );
        }
        break;
    }
    parts.forEach((geometries, shade) => {
      if (!geometries.length) return;
      const geometry = mergeGeometries(geometries, false);
      if (!geometry) throw new Error("Miniature geometry unavailable");
      owned.push(geometry);
      const material = new MeshStandardMaterial({
        color: shade ? 0xa8b4cc : 0xf5f7ff,
        roughness: 0.85,
        metalness: 0.05,
      });
      owned.push(material);
      const mesh = new Mesh(geometry, material);
      mesh.raycast = () => {};
      group.add(mesh);
    });
    return { group, dispose };
  } catch (error) {
    dispose();
    throw error;
  } finally {
    for (const geometries of parts)
      for (const geometry of geometries) geometry.dispose();
  }
}

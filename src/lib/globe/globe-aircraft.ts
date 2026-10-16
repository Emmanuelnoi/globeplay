import {
  BufferGeometry,
  DoubleSide,
  ExtrudeGeometry,
  Group,
  LatheGeometry,
  Mesh,
  MeshStandardMaterial,
  Shape,
  SphereGeometry,
  Vector2,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

/** Local +Z is forward and +Y is up. Three batches, no textures or extra lights. */
export function createAircraft() {
  const group = new Group();
  group.name = "expedition-aircraft";
  const white: BufferGeometry[] = [];
  const blue: BufferGeometry[] = [];
  const dark: BufferGeometry[] = [];
  const hull = (profile: [number, number][]) =>
    new LatheGeometry(
      profile.map(([radius, z]) => new Vector2(radius, z)),
      16,
    ).rotateX(Math.PI / 2);
  white.push(
    hull([
      [0, -0.19],
      [0.009, -0.17],
      [0.021, -0.11],
      [0.026, -0.045],
      [0.026, 0.09],
      [0.022, 0.135],
      [0.013, 0.165],
      [0, 0.18],
    ]),
  );
  const panel = (points: [number, number][], thickness = 0.005) => {
    const shape = new Shape(points.map(([x, y]) => new Vector2(x, y)));
    return new ExtrudeGeometry(shape, {
      depth: thickness,
      bevelEnabled: true,
      bevelSegments: 1,
      steps: 1,
      bevelSize: 0.001,
      bevelThickness: 0.001,
    }).translate(0, 0, -thickness / 2);
  };
  for (const side of [-1, 1]) {
    // Swept main wing and smaller horizontal tail, both with solid thickness.
    white.push(
      panel([
        [side * 0.018, 0.05],
        [side * 0.185, -0.065],
        [side * 0.185, -0.09],
        [side * 0.02, -0.045],
      ]).rotateX(Math.PI / 2),
    );
    white.push(
      panel([
        [side * 0.009, -0.11],
        [side * 0.078, -0.165],
        [side * 0.078, -0.181],
        [side * 0.009, -0.16],
      ])
        .rotateX(Math.PI / 2)
        .translate(0, 0.012, 0),
    );
    // Upturned blue wing tips.
    blue.push(
      panel(
        [
          [-0.09, 0],
          [-0.065, 0],
          [-0.08, 0.034],
          [-0.094, 0.033],
        ],
        0.003,
      )
        .rotateY(-Math.PI / 2)
        .translate(side * 0.184, 0, 0),
    );
    white.push(
      hull([
        [0, -0.065],
        [0.012, -0.06],
        [0.016, -0.035],
        [0.017, 0.015],
        [0.014, 0.023],
        [0, 0.023],
      ]).translate(side * 0.075, -0.019, 0),
    );
    dark.push(
      new SphereGeometry(1, 12, 8)
        .scale(0.012, 0.012, 0.002)
        .translate(side * 0.075, -0.019, 0.024),
    );
    // Window rows are merged into the glazing batch, not separate draw calls.
    for (let i = 0; i < 9; i++) {
      dark.push(
        new SphereGeometry(1, 6, 4)
          .scale(0.0015, 0.003, 0.0035)
          .translate(side * 0.0245, 0.009, 0.098 - i * 0.018),
      );
    }
  }
  blue.push(
    panel([
      [-0.17, 0.012],
      [-0.17, 0.086],
      [-0.145, 0.083],
      [-0.092, 0.015],
    ]).rotateY(-Math.PI / 2),
  );
  dark.push(
    new SphereGeometry(1, 16, 8)
      .scale(0.0185, 0.009, 0.024)
      .translate(0, 0.019, 0.127),
  );
  const geometries: BufferGeometry[] = [];
  const materials: MeshStandardMaterial[] = [];
  for (const [parts, color, roughness] of [
    [white, 0xeaf0ff, 0.48],
    [blue, 0x2868da, 0.36],
    [dark, 0x09172f, 0.24],
  ] as const) {
    const normalized = parts.map((part) => {
      const geometry = part.index ? part.toNonIndexed() : part;
      geometry.deleteAttribute("uv");
      if (part !== geometry) part.dispose();
      return geometry;
    });
    const geometry = mergeGeometries(normalized)!;
    normalized.forEach((part) => part.dispose());
    const material = new MeshStandardMaterial({
      color,
      roughness,
      metalness: 0.15,
      side: DoubleSide,
    });
    const mesh = new Mesh(geometry, material);
    mesh.name =
      parts === white
        ? "airframe"
        : parts === blue
          ? "livery"
          : "glazing-and-intakes";
    group.add(mesh);
    geometries.push(geometry);
    materials.push(material);
  }
  return { group, geometries, materials };
}

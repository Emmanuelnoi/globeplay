import type {
  GlobeCountryGeometry,
  GlobePosition,
} from "./globe-geography.types";

interface Geometry {
  id?: string | number;
  type: string;
  arcs?: number[][] | number[][][];
  coordinates?: GlobePosition[][] | GlobePosition[][][];
  properties?: Record<string, unknown>;
}

/** Retain country rings alongside boundary lines, decoded in the same geography worker. */
export function parseCountryGeometry(payload: unknown): GlobeCountryGeometry[] {
  const data = payload as {
    type: string;
    arcs?: GlobePosition[][];
    transform?: { scale: GlobePosition; translate: GlobePosition };
    objects?: Record<string, { geometries?: Geometry[] }>;
    features?: Array<{
      geometry: Geometry | null;
      properties?: Record<string, unknown>;
    }>;
  };
  const result: GlobeCountryGeometry[] = [];
  function add(geometry: Geometry, properties = geometry.properties) {
    const name =
      properties?.name ??
      properties?.NAME_LONG ??
      properties?.ADMIN ??
      properties?.NAME;
    if (typeof name !== "string" || !geometry.coordinates) return;
    const polygons =
      geometry.type === "Polygon"
        ? [geometry.coordinates as GlobePosition[][]]
        : geometry.type === "MultiPolygon"
          ? (geometry.coordinates as GlobePosition[][][])
          : [];
    const identity = properties?.ISO_A3_EH ?? properties?.ISO_A3 ?? geometry.id;
    if (polygons.length)
      result.push({
        name,
        polygons,
        ...(identity !== undefined ? { identity: String(identity) } : {}),
      });
  }
  if (data.type === "FeatureCollection") {
    for (const feature of data.features ?? []) {
      if (feature.geometry) add(feature.geometry, feature.properties);
    }
    return result;
  }
  if (data.type !== "Topology") return result;

  const decoded = (data.arcs ?? []).map((arc) => {
    let x = 0;
    let y = 0;
    return arc.map((point): GlobePosition => {
      if (!data.transform) return point;
      x += point[0];
      y += point[1];
      return [
        x * data.transform.scale[0] + data.transform.translate[0],
        y * data.transform.scale[1] + data.transform.translate[1],
      ];
    });
  });
  function ring(indexes: number[]): GlobePosition[] {
    const points: GlobePosition[] = [];
    for (const index of indexes) {
      const arc = decoded[index < 0 ? ~index : index];
      if (!arc) throw new Error("Invalid country arc index");
      const ordered = index < 0 ? [...arc].reverse() : arc;
      points.push(...(points.length ? ordered.slice(1) : ordered));
    }
    return points;
  }
  const object = data.objects?.countries;
  for (const collection of object
    ? [object]
    : Object.values(data.objects ?? {})) {
    for (const geometry of collection.geometries ?? []) {
      if (!geometry.arcs) continue;
      const polygons =
        geometry.type === "Polygon"
          ? [geometry.arcs as number[][]]
          : geometry.type === "MultiPolygon"
            ? (geometry.arcs as number[][][])
            : [];
      add({
        ...geometry,
        type: "MultiPolygon",
        coordinates: polygons.map((polygon) => polygon.map(ring)),
      });
    }
  }
  return result;
}

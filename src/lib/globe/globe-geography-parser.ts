import type { GlobeBoundaryData } from "./globe-geography.types";
import { parseCountryGeometry } from "./globe-country-geometry";

type Position = [number, number];

interface TopologyTransform {
  scale: [number, number];
  translate: [number, number];
}

interface TopologyGeometry {
  arcs?: unknown;
}

interface TopologyPayload {
  type: "Topology";
  arcs: Position[][];
  transform?: TopologyTransform;
  objects: Record<string, { geometries?: TopologyGeometry[] }>;
}

interface GeoJsonGeometry {
  type: "Polygon" | "MultiPolygon";
  coordinates: unknown;
}

interface GeoJsonPayload {
  type: "FeatureCollection";
  features: Array<{ geometry: GeoJsonGeometry | null }>;
}

function isPosition(value: unknown): value is Position {
  return (
    Array.isArray(value) &&
    value.length >= 2 &&
    typeof value[0] === "number" &&
    typeof value[1] === "number"
  );
}

function addSegment(
  target: number[],
  start: Position,
  end: Position,
  radius: number,
) {
  if (Math.abs(start[0] - end[0]) > 180) return;

  for (const [longitude, latitude] of [start, end]) {
    const latitudeRadians = (latitude * Math.PI) / 180;
    const longitudeRadians = (longitude * Math.PI) / 180;
    const latitudeRadius = Math.cos(latitudeRadians) * radius;
    target.push(
      latitudeRadius * Math.cos(longitudeRadians),
      Math.sin(latitudeRadians) * radius,
      -latitudeRadius * Math.sin(longitudeRadians),
    );
  }
}

function addLine(target: number[], line: Position[], radius: number) {
  for (let index = 1; index < line.length; index += 1) {
    addSegment(target, line[index - 1], line[index], radius);
  }
}

function collectArcIndexes(value: unknown, indexes: Set<number>) {
  if (typeof value === "number" && Number.isInteger(value)) {
    indexes.add(value < 0 ? ~value : value);
    return;
  }
  if (!Array.isArray(value)) return;
  for (const child of value) collectArcIndexes(child, indexes);
}

function parseTopology(
  payload: TopologyPayload,
  radius: number,
): GlobeBoundaryData {
  const positions: number[] = [];
  const arcIndexes = new Set<number>();
  const countryObject = payload.objects.countries;
  const objects = countryObject
    ? [countryObject]
    : Object.values(payload.objects);
  let countryCount = 0;

  for (const object of objects) {
    const geometries = object.geometries ?? [];
    countryCount += geometries.length;
    for (const geometry of geometries) {
      collectArcIndexes(geometry.arcs, arcIndexes);
    }
  }

  for (const arcIndex of arcIndexes) {
    const arc = payload.arcs[arcIndex];
    if (!arc) continue;
    const decoded: Position[] = [];
    let x = 0;
    let y = 0;

    for (const point of arc) {
      if (payload.transform) {
        x += point[0];
        y += point[1];
        decoded.push([
          x * payload.transform.scale[0] + payload.transform.translate[0],
          y * payload.transform.scale[1] + payload.transform.translate[1],
        ]);
      } else {
        decoded.push(point);
      }
    }
    addLine(positions, decoded, radius);
  }

  return {
    positions: new Float32Array(positions),
    countryCount,
    segmentCount: positions.length / 6,
    source: "topojson",
    countries: parseCountryGeometry(payload),
  };
}

function collectGeoJsonRings(value: unknown, rings: Position[][]) {
  if (!Array.isArray(value) || value.length === 0) return;
  if (isPosition(value[0])) {
    rings.push(value.filter(isPosition));
    return;
  }
  for (const child of value) collectGeoJsonRings(child, rings);
}

function parseGeoJson(
  payload: GeoJsonPayload,
  radius: number,
): GlobeBoundaryData {
  const positions: number[] = [];

  for (const feature of payload.features) {
    if (!feature.geometry) continue;
    const rings: Position[][] = [];
    collectGeoJsonRings(feature.geometry.coordinates, rings);
    for (const ring of rings) addLine(positions, ring, radius);
  }

  return {
    positions: new Float32Array(positions),
    countryCount: payload.features.length,
    segmentCount: positions.length / 6,
    source: "geojson",
    countries: parseCountryGeometry(payload),
  };
}

export function parseGlobeGeography(
  payload: unknown,
  radius: number,
): GlobeBoundaryData {
  if (!payload || typeof payload !== "object") {
    throw new Error("Geography payload must be an object");
  }

  const type = (payload as { type?: unknown }).type;
  if (type === "Topology") {
    const topology = payload as TopologyPayload;
    if (!Array.isArray(topology.arcs) || !topology.objects) {
      throw new Error("Invalid TopoJSON topology");
    }
    return parseTopology(topology, radius);
  }

  if (type === "FeatureCollection") {
    const geoJson = payload as GeoJsonPayload;
    if (!Array.isArray(geoJson.features)) {
      throw new Error("Invalid GeoJSON feature collection");
    }
    return parseGeoJson(geoJson, radius);
  }

  throw new Error("Unsupported geography format");
}

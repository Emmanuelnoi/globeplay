import { resolveCountry } from "@/lib/countries/country-catalog";
import type {
  GlobeCountryGeometry,
  GlobePosition,
} from "./globe-geography.types";

interface IndexedPolygon {
  id: string;
  rings: GlobePosition[][];
  bounds: [number, number, number, number];
}

function unwrap(ring: GlobePosition[]): GlobePosition[] {
  let previous = ring[0]?.[0] ?? 0;
  return ring.map(([longitude, latitude]) => {
    while (longitude - previous > 180) longitude -= 360;
    while (longitude - previous < -180) longitude += 360;
    previous = longitude;
    return [longitude, latitude];
  });
}

function contains(
  ring: GlobePosition[],
  longitude: number,
  latitude: number,
): boolean {
  if (ring.length < 3) return false;
  longitude += 360 * Math.round((ring[0][0] - longitude) / 360);
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [x, y] = ring[i];
    const [px, py] = ring[j];
    const cross = (longitude - x) * (py - y) - (latitude - y) * (px - x);
    if (
      Math.abs(cross) < 1e-9 &&
      longitude >= Math.min(x, px) &&
      longitude <= Math.max(x, px) &&
      latitude >= Math.min(y, py) &&
      latitude <= Math.max(y, py)
    )
      return true;
    if (
      y > latitude !== py > latitude &&
      longitude < ((px - x) * (latitude - y)) / (py - y) + x
    )
      inside = !inside;
  }
  return inside;
}

/** Ten-degree broad-phase grid; exact polygon tests preserve holes and antimeridian islands. */
export class GlobeCountryIndex {
  private readonly cells = new Map<string, Set<IndexedPolygon>>();
  readonly geometryById = new Map<string, GlobeCountryGeometry[]>();

  constructor(countries: readonly GlobeCountryGeometry[]) {
    for (const geometry of countries) {
      const country =
        (geometry.identity ? resolveCountry(geometry.identity) : undefined) ??
        resolveCountry(geometry.name);
      if (!country) continue; // Unsupported territories never inherit a nearby country's identity.
      const geometries = this.geometryById.get(country.id) ?? [];
      geometries.push(geometry);
      this.geometryById.set(country.id, geometries);
      for (const polygon of geometry.polygons) {
        const rings = polygon.map(unwrap);
        if (!rings[0]?.length) continue;
        const xs = rings[0].map((point) => point[0]);
        const ys = rings[0].map((point) => point[1]);
        const bounds: IndexedPolygon["bounds"] = [
          Math.min(...xs),
          Math.min(...ys),
          Math.max(...xs),
          Math.max(...ys),
        ];
        const entry: IndexedPolygon = { id: country.id, rings, bounds };
        for (
          let x = Math.floor(bounds[0] / 10);
          x <= Math.floor(bounds[2] / 10);
          x++
        ) {
          for (
            let y = Math.floor(bounds[1] / 10);
            y <= Math.floor(bounds[3] / 10);
            y++
          ) {
            const key = `${(((x + 18) % 36) + 36) % 36}:${y}`;
            const cell = this.cells.get(key) ?? new Set<IndexedPolygon>();
            cell.add(entry);
            this.cells.set(key, cell);
          }
        }
      }
    }
  }

  findCountry(longitude: number, latitude: number): string | null {
    if (
      !Number.isFinite(longitude) ||
      !Number.isFinite(latitude) ||
      Math.abs(latitude) > 90
    )
      return null;
    const x = Math.floor(longitude / 10);
    const candidates = this.cells.get(
      `${(((x + 18) % 36) + 36) % 36}:${Math.floor(latitude / 10)}`,
    );
    for (const candidate of candidates ?? []) {
      const [minX, minY, maxX, maxY] = candidate.bounds;
      const localLongitude =
        longitude + 360 * Math.round(((minX + maxX) / 2 - longitude) / 360);
      if (
        localLongitude < minX ||
        localLongitude > maxX ||
        latitude < minY ||
        latitude > maxY
      )
        continue;
      if (
        contains(candidate.rings[0], localLongitude, latitude) &&
        !candidate.rings
          .slice(1)
          .some((hole) => contains(hole, localLongitude, latitude))
      )
        return candidate.id;
    }
    return null;
  }
}

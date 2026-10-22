import {
  BufferGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  Raycaster,
  RingGeometry,
  SphereGeometry,
  Vector2,
  Vector3,
} from "three";
import { getCountryById } from "@/lib/countries/country-catalog";
import { GlobeCountryIndex } from "./globe-country-index";
import type { GlobeCountryGeometry } from "./globe-geography.types";
import type { GlobeResourceRegistry } from "./globe-resource-registry";

export function countryPosition(
  latitude: number,
  longitude: number,
  radius = 2,
): Vector3 {
  const lat = (latitude * Math.PI) / 180;
  const lon = (longitude * Math.PI) / 180;
  return new Vector3(
    radius * Math.cos(lat) * Math.cos(lon),
    radius * Math.sin(lat),
    -radius * Math.cos(lat) * Math.sin(lon),
  );
}

interface Options {
  canvas: HTMLCanvasElement;
  camera: PerspectiveCamera;
  earth: Mesh;
  group: Group;
  resources: GlobeResourceRegistry;
  invalidate: () => void;
  onSelect?: (id: string | null) => void;
  onHover?: (id: string | null) => void;
  onBeforeSelect?: (x: number, y: number, coarse: boolean) => boolean;
}

/** Earth raycast → local longitude/latitude → indexed polygons. No React or per-country meshes. */
export class GlobeCountryInteraction {
  private readonly raycaster = new Raycaster();
  private readonly pointer = new Vector2();
  private index = new GlobeCountryIndex([]);
  private selectedId: string | null = null;
  private comparedIds: string[] = [];
  private hoveredId: string | null = null;
  private enabled = true;
  private frame = 0;
  private readonly pointers = new Map<number, { x: number; y: number }>();
  private dragged = false;
  private selectedLine: LineSegments;
  private hoveredLine: LineSegments;
  private comparedLine: LineSegments;
  private comparisonMarkers: Mesh[];
  private marker: Mesh;
  private readonly markerNormal = new Vector3();
  private readonly markerCameraPosition = new Vector3();
  private readonly ringNormal = new Vector3(0, 0, 1);

  constructor(private readonly options: Options) {
    const createLine = (color: number, opacity = 0.95) =>
      new LineSegments(
        options.resources.track(new BufferGeometry()),
        options.resources.track(
          new LineBasicMaterial({
            color,
            transparent: true,
            opacity,
            depthWrite: false,
          }),
        ),
      );
    this.selectedLine = createLine(0x4b8dff);
    this.hoveredLine = createLine(0x79a9ff);
    this.comparedLine = createLine(0x79a9ff, 0.68);
    this.selectedLine.name = "globe-selected-outline";
    this.comparedLine.name = "globe-compared-outline";
    const markerGeometry = options.resources.track(
      new SphereGeometry(0.024, 12, 8),
    );
    const markerMaterial = options.resources.track(
      new MeshBasicMaterial({ color: 0x79a9ff }),
    );
    this.comparisonMarkers = Array.from({ length: 5 }, (_, index) => {
      const marker = new Mesh(markerGeometry, markerMaterial);
      marker.name = `globe-comparison-dot-${index}`;
      marker.visible = false;
      return marker;
    });
    this.marker = new Mesh(
      options.resources.track(new RingGeometry(0.041, 0.052, 32)),
      options.resources.track(
        new MeshBasicMaterial({ color: 0x4b8dff, side: DoubleSide }),
      ),
    );
    this.marker.name = "globe-selected-locator";
    this.marker.visible = false;
    options.canvas.dataset.selectedMarkerShape = "locator";
    options.canvas.dataset.comparisonMarkerShape = "dot";
    options.group.add(
      this.selectedLine,
      this.hoveredLine,
      this.comparedLine,
      this.marker,
      ...this.comparisonMarkers,
    );
    for (const [type, listener] of [
      ["pointerdown", this.onPointerDown],
      ["pointermove", this.onPointerMove],
      ["pointerup", this.onPointerUp],
      ["pointercancel", this.onPointerCancel],
      ["pointerleave", this.onPointerLeave],
    ] as const) {
      options.canvas.addEventListener(type, listener);
      options.resources.addCleanup(() =>
        options.canvas.removeEventListener(type, listener),
      );
    }
    options.resources.addCleanup(() => cancelAnimationFrame(this.frame));
  }

  setGeometry(countries: GlobeCountryGeometry[]) {
    this.index = new GlobeCountryIndex(countries);
    // Reuse fixed-capacity attributes on pointer changes to avoid GPU allocation churn.
    let capacity = 1;
    for (const geometries of this.index.geometryById.values()) {
      const count = geometries.reduce(
        (sum, country) =>
          sum +
          country.polygons.reduce(
            (total, polygon) =>
              total +
              polygon.reduce(
                (size, ring) => size + Math.max(0, ring.length - 1) * 6,
                0,
              ),
            0,
          ),
        0,
      );
      capacity = Math.max(capacity, count);
    }
    for (const line of [
      this.selectedLine,
      this.hoveredLine,
      this.comparedLine,
    ]) {
      line.geometry.setAttribute(
        "position",
        new Float32BufferAttribute(
          new Float32Array(capacity * (line === this.comparedLine ? 5 : 1)),
          3,
        ),
      );
      line.geometry.setDrawRange(0, 0);
      line.frustumCulled = false;
    }
    this.setSelectedCountry(this.selectedId);
    this.setComparedCountries(this.comparedIds);
  }

  setEnabled(enabled: boolean) {
    this.enabled = enabled;
    if (!enabled) this.setHover(null);
  }

  setSelectedCountry(id: string | null) {
    const country = id ? getCountryById(id) : undefined;
    this.selectedId = country?.id ?? null;
    this.drawOutline(
      this.selectedLine,
      this.selectedId ? [this.selectedId] : [],
    );
    this.marker.visible = Boolean(country);
    if (country)
      this.marker.position.copy(
        countryPosition(country.latitude, country.longitude, 2.025),
      );
    if (country)
      this.marker.quaternion.setFromUnitVectors(
        this.ringNormal,
        this.markerNormal.copy(this.marker.position).normalize(),
      );
    this.updateComparisonVisuals();
    this.options.canvas.dataset.selectedCountry = this.selectedId ?? "";
    this.options.invalidate();
  }

  updateMarkerScale() {
    if (!this.marker.visible) return;
    const height = this.options.canvas.clientHeight;
    if (!height) return;
    this.options.camera.updateMatrixWorld();
    this.marker.getWorldPosition(this.markerCameraPosition);
    this.markerCameraPosition.applyMatrix4(
      this.options.camera.matrixWorldInverse,
    );
    const depth = Math.max(0.001, -this.markerCameraPosition.z);
    const unitsPerPixel =
      (2 * depth * Math.tan((this.options.camera.fov * Math.PI) / 360)) /
      height;
    // Keep the locator 14 CSS pixels across, including at the closest zoom.
    this.marker.scale.setScalar((7 * unitsPerPixel) / 0.052);
  }

  setComparedCountries(ids: readonly string[]) {
    this.comparedIds = [
      ...new Set(ids.filter((id) => Boolean(getCountryById(id)))),
    ].slice(0, 5);
    this.updateComparisonVisuals();
    this.options.canvas.dataset.comparedCountries = this.comparedIds.join(",");
    this.options.invalidate();
  }

  private updateComparisonVisuals() {
    this.drawOutline(
      this.comparedLine,
      this.comparedIds.filter((id) => id !== this.selectedId),
    );
    this.comparisonMarkers.forEach((marker, i) => {
      const country = getCountryById(this.comparedIds[i] ?? "");
      marker.visible = Boolean(country);
      if (country)
        marker.position.copy(
          countryPosition(country.latitude, country.longitude, 2.028),
        );
    });
  }

  private drawOutline(line: LineSegments, ids: readonly string[]) {
    const attribute = line.geometry.getAttribute("position");
    if (!attribute) return;
    let index = 0;
    for (const country of ids.flatMap(
      (id) => this.index.geometryById.get(id) ?? [],
    )) {
      for (const polygon of country.polygons)
        for (const ring of polygon) {
          for (let i = 1; i < ring.length; i++) {
            if (Math.abs(ring[i][0] - ring[i - 1][0]) > 180) continue;
            for (const [lon, lat] of [ring[i - 1], ring[i]]) {
              const point = countryPosition(lat, lon, 2.012);
              attribute.setXYZ(index++, point.x, point.y, point.z);
            }
          }
        }
    }
    attribute.needsUpdate = true;
    line.geometry.setDrawRange(0, index);
  }

  private pick(x: number, y: number): string | null {
    if (!this.enabled) return null;
    const rect = this.options.canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    this.pointer.set(
      ((x - rect.left) / rect.width) * 2 - 1,
      -((y - rect.top) / rect.height) * 2 + 1,
    );
    this.options.camera.updateMatrixWorld();
    this.options.group.updateMatrixWorld(true);
    this.raycaster.setFromCamera(this.pointer, this.options.camera);
    const hit = this.raycaster.intersectObject(this.options.earth, false)[0];
    if (!hit) return null;
    const local = this.options.group
      .worldToLocal(hit.point.clone())
      .normalize();
    return this.index.findCountry(
      (Math.atan2(-local.z, local.x) * 180) / Math.PI,
      (Math.asin(local.y) * 180) / Math.PI,
    );
  }

  private setHover(id: string | null) {
    if (id === this.hoveredId) return;
    this.hoveredId = id;
    this.drawOutline(
      this.hoveredLine,
      id && id !== this.selectedId ? [id] : [],
    );
    this.options.canvas.style.cursor = id ? "pointer" : "grab";
    this.options.onHover?.(id);
    this.options.invalidate();
  }

  private readonly onPointerDown = (event: PointerEvent) => {
    if (event.button !== 0) return;
    cancelAnimationFrame(this.frame);
    this.frame = 0;
    if (!this.pointers.size) this.dragged = false;
    this.pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (this.pointers.size > 1) this.dragged = true;
    this.setHover(null);
  };
  private readonly onPointerMove = (event: PointerEvent) => {
    const start = this.pointers.get(event.pointerId);
    if (
      start &&
      Math.hypot(event.clientX - start.x, event.clientY - start.y) > 6
    )
      this.dragged = true;
    if (this.pointers.size || event.pointerType === "touch" || this.frame)
      return;
    const { clientX, clientY } = event;
    this.frame = requestAnimationFrame(() => {
      this.frame = 0;
      this.setHover(this.pick(clientX, clientY));
    });
  };
  private readonly onPointerUp = (event: PointerEvent) => {
    const start = this.pointers.get(event.pointerId);
    this.pointers.delete(event.pointerId);
    if (
      !this.enabled ||
      !start ||
      this.dragged ||
      Math.hypot(event.clientX - start.x, event.clientY - start.y) > 6
    )
      return;
    if (
      this.options.onBeforeSelect?.(
        event.clientX,
        event.clientY,
        event.pointerType === "touch" || event.pointerType === "pen",
      )
    )
      return;
    this.options.onSelect?.(this.pick(event.clientX, event.clientY));
  };
  private readonly onPointerCancel = (event: PointerEvent) => {
    this.pointers.delete(event.pointerId);
    this.dragged = true;
    this.setHover(null);
  };
  private readonly onPointerLeave = () => {
    cancelAnimationFrame(this.frame);
    this.frame = 0;
    this.setHover(null);
  };
}

import {
  BufferGeometry,
  Float32BufferAttribute,
  Group,
  Line,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshBasicMaterial,
  RingGeometry,
  SphereGeometry,
  Vector3,
} from "three";
import type { GlobeRouteCommand } from "./globe-engine.types";
import type { GlobeCapabilityTier } from "./globe-capabilities";
import type { FlightLocation } from "./globe-flight.types";

export function routePosition(
  latitude: number,
  longitude: number,
  radius = 2.035,
) {
  const lat = (latitude * Math.PI) / 180,
    lon = (longitude * Math.PI) / 180;
  return new Vector3(
    Math.cos(lat) * Math.cos(lon),
    Math.sin(lat),
    -Math.cos(lat) * Math.sin(lon),
  ).multiplyScalar(radius);
}

/** atan2 remains stable near both zero and pi; exact antipodes use a fixed normal. */
export function routeArc(from: Vector3, to: Vector3, segments = 48): Vector3[] {
  const a = from.clone().normalize(),
    b = to.clone().normalize();
  const axis = a.clone().cross(b);
  const crossLength = axis.length();
  const angle = Math.atan2(crossLength, Math.max(-1, Math.min(1, a.dot(b))));
  if (crossLength < 1e-12)
    axis
      .copy(a)
      .cross(Math.abs(a.y) < 0.9 ? new Vector3(0, 1, 0) : new Vector3(1, 0, 0));
  axis.normalize();
  const count = Math.max(2, Math.floor(segments));
  const points = Array.from({ length: count + 1 }, (_, i) =>
    a
      .clone()
      .applyAxisAngle(axis, (angle * i) / count)
      .multiplyScalar(2.035),
  );
  points[count].copy(b).multiplyScalar(2.035);
  return points;
}

export function validRouteCommand(command: GlobeRouteCommand): boolean {
  const { stops, legs, progress } = command;
  const ids = new Set(stops.map((stop) => stop.id));
  return Boolean(
    command.scope &&
    command.scope.length <= 512 &&
    stops.length <= 8 &&
    progress &&
    Number.isInteger(progress.total) &&
    // A mystery reveal or the start of a border puzzle can contain one place.
    // Expedition pack minimum lengths belong to content validation, not rendering.
    progress.total >= 1 &&
    progress.total <= 8 &&
    Number.isInteger(progress.current) &&
    progress.current >= 0 &&
    progress.current <= progress.total &&
    stops.length <= progress.total &&
    ids.size === stops.length &&
    stops.every(
      (stop) =>
        stop.id.length > 0 &&
        stop.id.length <= 80 &&
        Number.isFinite(stop.latitude) &&
        Math.abs(stop.latitude) <= 90 &&
        Number.isFinite(stop.longitude) &&
        Math.abs(stop.longitude) <= 180,
    ) &&
    (command.currentStopId === null || ids.has(command.currentStopId)) &&
    legs.length <= Math.max(0, stops.length - 1) &&
    new Set(legs.map((leg) => JSON.stringify([leg.fromId, leg.toId]))).size ===
      legs.length &&
    legs.every(
      (leg) =>
        leg.fromId !== leg.toId && ids.has(leg.fromId) && ids.has(leg.toId),
    ),
  );
}

type Stop = GlobeRouteCommand["stops"][number];
type Leg = { line: Line; from: Stop; to: Stop };
const UP = new Vector3(0, 1, 0);

/** Static, noninteractive geometry. The layer owns and releases each resource once. */
export class GlobeRouteLayer {
  readonly group = new Group();
  private readonly resources = new Set<
    BufferGeometry | LineBasicMaterial | MeshBasicMaterial
  >();
  private legs: Leg[] = [];
  private signature: string | null = null;
  private disposed = false;
  stopCount = 0;
  constructor(private readonly tier: GlobeCapabilityTier = "balanced") {}
  get legCount() {
    return this.legs.filter((leg) => leg.line.visible).length;
  }

  setRoute(command: GlobeRouteCommand | null) {
    if (this.disposed) return;
    if (!command || !validRouteCommand(command)) {
      this.clear();
      return;
    }
    const signature = JSON.stringify([
      command.scope,
      command.stops,
      command.legs,
      command.currentStopId,
    ]);
    if (this.signature === signature) return;
    this.clear();
    this.signature = signature;
    this.stopCount = command.stops.length;
    if (!command.stops.length) return;
    const own = <
      T extends BufferGeometry | LineBasicMaterial | MeshBasicMaterial,
    >(
      resource: T,
    ): T => {
      this.resources.add(resource);
      return resource;
    };
    const markerGeometry = own(
      new SphereGeometry(0.023, this.tier === "low" ? 6 : 10, 6),
    );
    const markerMaterial = own(new MeshBasicMaterial({ color: 0x4b8dff }));
    const lineMaterial = own(
      new LineBasicMaterial({
        color: 0x4b8dff,
        transparent: true,
        opacity: 0.65,
        depthWrite: false,
      }),
    );
    const byId = new Map(command.stops.map((stop) => [stop.id, stop]));
    for (const stop of command.stops) {
      const marker = new Mesh(markerGeometry, markerMaterial);
      marker.position.copy(routePosition(stop.latitude, stop.longitude));
      marker.raycast = () => {};
      this.group.add(marker);
    }
    for (const leg of command.legs) {
      const from = byId.get(leg.fromId)!,
        to = byId.get(leg.toId)!;
      const points = routeArc(
        routePosition(from.latitude, from.longitude),
        routePosition(to.latitude, to.longitude),
        this.tier === "low" ? 24 : 48,
      );
      const geometry = own(new BufferGeometry().setFromPoints(points));
      const line = new Line(geometry, lineMaterial);
      line.raycast = () => {};
      this.group.add(line);
      this.legs.push({ line, from, to });
    }
    const current = command.currentStopId
      ? byId.get(command.currentStopId)
      : undefined;
    if (current) {
      const locator = new Group();
      const normal = routePosition(current.latitude, current.longitude, 1);
      locator.position.copy(normal).multiplyScalar(2.045);
      locator.quaternion.setFromUnitVectors(UP, normal);
      const ring = new Mesh(
        own(
          new RingGeometry(0.17, 0.177, this.tier === "low" ? 16 : 32).rotateX(
            -Math.PI / 2,
          ),
        ),
        markerMaterial,
      );
      ring.raycast = () => {};
      const cross = new LineSegments(
        own(
          new BufferGeometry().setAttribute(
            "position",
            new Float32BufferAttribute(
              [
                -0.22, 0, 0, -0.19, 0, 0, 0.19, 0, 0, 0.22, 0, 0, 0, 0, -0.22,
                0, 0, -0.19, 0, 0, 0.19, 0, 0, 0.22,
              ],
              3,
            ),
          ),
        ),
        own(new LineBasicMaterial({ color: 0x4b8dff })),
      );
      cross.raycast = () => {};
      const endpoint = new Mesh(
        own(new SphereGeometry(0.033, 8, 6)),
        own(new MeshBasicMaterial({ color: 0xf5f7ff })),
      );
      endpoint.raycast = () => {};
      locator.add(ring, cross, endpoint);
      this.group.add(locator);
    }
  }

  /** The aircraft owns coincident travel geometry until it ends. No buffer churn. */
  setFlight(
    from: Pick<FlightLocation, "latitude" | "longitude"> | null,
    to?: Pick<FlightLocation, "latitude" | "longitude">,
  ) {
    const same = (a: Stop, b: Pick<FlightLocation, "latitude" | "longitude">) =>
      routePosition(a.latitude, a.longitude, 1).distanceToSquared(
        routePosition(b.latitude, b.longitude, 1),
      ) < 1e-12;
    for (const leg of this.legs)
      leg.line.visible = !(
        from &&
        to &&
        ((same(leg.from, from) && same(leg.to, to)) ||
          (same(leg.from, to) && same(leg.to, from)))
      );
  }
  clear() {
    this.group.clear();
    for (const resource of this.resources) resource.dispose();
    this.resources.clear();
    this.legs = [];
    this.signature = null;
    this.stopCount = 0;
  }
  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.clear();
    this.group.removeFromParent();
  }
}

import {
  BufferGeometry,
  Float32BufferAttribute,
  Group,
  Line,
  LineBasicMaterial,
  LineDashedMaterial,
  Mesh,
  MeshBasicMaterial,
  SphereGeometry,
  Vector3,
} from "three";
import type { GlobeRouteCommand } from "./globe-engine.types";

export function routePosition(
  latitude: number,
  longitude: number,
  radius = 2.035,
) {
  const lat = (latitude * Math.PI) / 180;
  const lon = (longitude * Math.PI) / 180;
  return new Vector3(
    Math.cos(lat) * Math.cos(lon),
    Math.sin(lat),
    -Math.cos(lat) * Math.sin(lon),
  ).multiplyScalar(radius);
}
/** Great-circle interpolation with a stable orthogonal arc for antipodal points. */
export function routeArc(from: Vector3, to: Vector3, segments = 48): Vector3[] {
  const a = from.clone().normalize();
  const b = to.clone().normalize();
  const angle = Math.acos(Math.max(-1, Math.min(1, a.dot(b))));
  let axis = a.clone().cross(b);
  if (axis.lengthSq() < 1e-12)
    axis = a
      .clone()
      .cross(Math.abs(a.y) < 0.9 ? new Vector3(0, 1, 0) : new Vector3(1, 0, 0));
  axis.normalize();
  return Array.from({ length: segments + 1 }, (_, index) =>
    a
      .clone()
      .applyAxisAngle(axis, (angle * index) / segments)
      .multiplyScalar(2.035),
  );
}

/** Layer owns its replaceable GPU resources; clear/dispose do not grow the engine registry. */
export class GlobeRouteLayer {
  readonly group = new Group();
  private geometries: BufferGeometry[] = [];
  private materials: (
    LineBasicMaterial | LineDashedMaterial | MeshBasicMaterial
  )[] = [];
  setRoute(command: GlobeRouteCommand | null) {
    this.clear();
    if (
      !command ||
      command.stops.length > 8 ||
      command.stops.length < 3 ||
      !Number.isInteger(command.activeIndex) ||
      command.activeIndex < -1 ||
      command.activeIndex >= command.stops.length ||
      (command.revealedCount !== undefined &&
        (!Number.isInteger(command.revealedCount) ||
          command.revealedCount < 0 ||
          command.revealedCount > command.stops.length)) ||
      command.stops.some(
        (stop) =>
          !Number.isFinite(stop.latitude) ||
          Math.abs(stop.latitude) > 90 ||
          !Number.isFinite(stop.longitude) ||
          Math.abs(stop.longitude) > 180,
      )
    )
      return;
    const markerGeometry = new SphereGeometry(0.035, 8, 6);
    this.geometries.push(markerGeometry);
    command.stops
      .slice(0, command.revealedCount ?? command.stops.length)
      .forEach((stop, index) => {
        const markerMaterial = new MeshBasicMaterial({
          color:
            index === command.activeIndex
              ? 0xf5f7ff
              : index < command.activeIndex
                ? 0x4b8dff
                : 0x7f8da8,
        });
        this.materials.push(markerMaterial);
        const marker = new Mesh(markerGeometry, markerMaterial);
        marker.position.copy(routePosition(stop.latitude, stop.longitude));
        if (index === command.activeIndex) marker.scale.setScalar(1.6);
        this.group.add(marker);
        if (!index) return;
        const previous = command.stops[index - 1];
        const points = routeArc(
          routePosition(previous.latitude, previous.longitude),
          marker.position,
        );
        const geometry = new BufferGeometry();
        geometry.setAttribute(
          "position",
          new Float32BufferAttribute(
            points.flatMap((point) => point.toArray()),
            3,
          ),
        );
        this.geometries.push(geometry);
        const material =
          index > command.activeIndex
            ? new LineDashedMaterial({
                color: 0x7f8da8,
                dashSize: 0.045,
                gapSize: 0.035,
                transparent: true,
                opacity: 0.6,
              })
            : new LineBasicMaterial({
                color: index === command.activeIndex ? 0xf5f7ff : 0x4b8dff,
                transparent: true,
                opacity: 0.9,
              });
        this.materials.push(material);
        const line = new Line(geometry, material);
        line.computeLineDistances();
        this.group.add(line);
      });
  }
  clear() {
    this.group.clear();
    for (const geometry of this.geometries) geometry.dispose();
    for (const material of this.materials) material.dispose();
    this.geometries = [];
    this.materials = [];
  }
  dispose() {
    this.clear();
    this.group.removeFromParent();
  }
}

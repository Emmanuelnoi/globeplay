import { createAircraft } from "./globe-aircraft";
import {
  BufferGeometry,
  Float32BufferAttribute,
  Group,
  Line,
  LineBasicMaterial,
  Matrix4,
  MeshStandardMaterial,
  Vector3,
} from "three";
import { routeArc, routePosition } from "./globe-route-layer";
import type {
  GlobeFlightCommand,
  GlobeFlightReport,
  FlightEndReason,
  FlightResources,
} from "./globe-flight.types";

export function flightStatistics(values: readonly number[]) {
  if (!values.length) return { median: 0, p95: 0, worst: 0 };
  const sorted = [...values].sort((a, b) => a - b);
  return {
    median: sorted[Math.floor((sorted.length - 1) * 0.5)],
    p95: sorted[Math.ceil((sorted.length - 1) * 0.95)],
    worst: sorted.at(-1)!,
  };
}

/** Visible-time clock: suspension invalidates the previous frame timestamp. */
export class FlightClock {
  elapsedMs = 0;
  private previous: number | null = null;
  readonly intervals: number[] = [];
  constructor(readonly durationMs: number) {}
  pause() {
    this.previous = null;
  }
  tick(time: number) {
    if (this.previous !== null) {
      const delta = Math.max(0, time - this.previous);
      this.elapsedMs = Math.min(this.durationMs, this.elapsedMs + delta);
      if (this.intervals.length < 2_000) this.intervals.push(delta);
    }
    this.previous = time;
    return this.elapsedMs / this.durationMs;
  }
}

/** Flight owns and releases every GPU resource; frame updates allocate no geometry. */
export class GlobeFlightLayer {
  readonly group = new Group();
  readonly plane = new Group();
  readonly clock: FlightClock;
  readonly cameraDirection = new Vector3();
  following = true;
  private readonly points: Vector3[];
  private readonly geometries: BufferGeometry[] = [];
  private readonly materials: (MeshStandardMaterial | LineBasicMaterial)[] = [];
  private readonly trail: Line;
  private readonly up = new Vector3();
  private readonly forward = new Vector3();
  private readonly right = new Vector3();
  private readonly basis = new Matrix4();
  private readonly cpuSamples: number[] = [];
  private disposed = false;
  private during: FlightResources;

  constructor(
    readonly command: GlobeFlightCommand,
    readonly before: FlightResources,
  ) {
    this.clock = new FlightClock(command.durationMs);
    this.during = before;
    this.group.name = "globe-flight-layer";
    this.plane.name = "globe-flight-plane";
    const aircraft = createAircraft();
    this.plane.add(aircraft.group);
    this.geometries.push(...aircraft.geometries);
    this.materials.push(...aircraft.materials);
    this.points = routeArc(
      routePosition(command.from.latitude, command.from.longitude),
      routePosition(command.to.latitude, command.to.longitude),
      120,
    );
    this.points.forEach((point, index) =>
      point
        .normalize()
        .multiplyScalar(2.055 + 0.28 * Math.sin((Math.PI * index) / 120)),
    );
    const trailGeometry = new BufferGeometry();
    trailGeometry.setAttribute(
      "position",
      new Float32BufferAttribute(
        this.points.flatMap((point) => point.toArray()),
        3,
      ),
    );
    trailGeometry.setDrawRange(0, 0);
    this.geometries.push(trailGeometry);
    const trailMaterial = new LineBasicMaterial({
      color: 0x79a9ff,
      transparent: true,
      opacity: 0.8,
    });
    this.materials.push(trailMaterial);
    this.trail = new Line(trailGeometry, trailMaterial);
    this.group.add(this.trail, this.plane);
    this.updatePosition(0);
  }

  update(time: number) {
    const progress = this.clock.tick(time);
    this.updatePosition(progress);
    return progress;
  }

  private updatePosition(progress: number) {
    const fraction = progress * 120;
    const index = Math.min(119, Math.floor(fraction));
    this.plane.position.lerpVectors(
      this.points[index],
      this.points[index + 1],
      fraction - index,
    );
    this.up.copy(this.plane.position).normalize();
    this.forward
      .subVectors(this.points[index + 1], this.points[index])
      .normalize();
    this.right.crossVectors(this.up, this.forward).normalize();
    this.up.crossVectors(this.forward, this.right).normalize();
    this.basis.makeBasis(this.right, this.up, this.forward);
    this.plane.quaternion.setFromRotationMatrix(this.basis);
    this.cameraDirection.copy(this.plane.position).normalize();
    const end = Math.floor(fraction);
    const start = Math.max(0, end - 18);
    this.trail.geometry.setDrawRange(start, end - start + 1);
  }

  recordFrame(cpuMs: number, resources: FlightResources) {
    if (this.cpuSamples.length < 2_000) this.cpuSamples.push(cpuMs);
    this.during = {
      geometries: Math.max(this.during.geometries, resources.geometries),
      textures: Math.max(this.during.textures, resources.textures),
      drawCalls: Math.max(this.during.drawCalls, resources.drawCalls),
    };
  }

  report(reason: FlightEndReason, after: FlightResources): GlobeFlightReport {
    return {
      id: this.command.id,
      reason,
      following: this.following,
      elapsedMs: this.clock.elapsedMs,
      frameSamples: this.clock.intervals.length,
      frameIntervalMs: flightStatistics(this.clock.intervals),
      cpuFrameMs: flightStatistics(this.cpuSamples),
      before: this.before,
      during: this.during,
      after,
    };
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.group.removeFromParent();
    this.group.clear();
    this.plane.clear();
    this.geometries.forEach((geometry) => geometry.dispose());
    this.materials.forEach((material) => material.dispose());
  }
}

import {
  Group,
  Mesh,
  MeshBasicMaterial,
  RingGeometry,
  Vector3,
  type Material,
  Box3,
  PerspectiveCamera,
} from "three";
import type { GlobeCapabilityTier } from "./globe-capabilities";
import { createLandmarkModel } from "./globe-landmark-model";
import {
  LANDMARK_KINDS,
  type GlobeLandmarkCommand,
  type GlobeLandmarkRecord,
} from "./globe-landmark.types";
import { routePosition } from "./globe-route-layer";

const UP = new Vector3(0, 1, 0);
const SIZE = 0.15;
const REVEAL_MS = 180;
type Entry = {
  record: GlobeLandmarkRecord;
  group: Group;
  startedAt: number | null;
  materials: Material[];
  locator: Mesh<RingGeometry, MeshBasicMaterial>;
  dispose: () => void;
};

/** Owns replaceable GPU resources; never registers per-run objects globally. */
export class GlobeLandmarkLayer {
  readonly group = new Group();
  private scope: string | null = null;
  private readonly entries = new Map<string, Entry>();
  private disposed = false;

  constructor(
    private readonly tier: GlobeCapabilityTier,
    private readonly reducedMotion: boolean,
  ) {}

  setLandmarks(
    command: GlobeLandmarkCommand | null,
    now: number,
    suspended = false,
  ) {
    if (this.disposed) return;
    if (!command || !this.valid(command)) {
      this.clear();
      return;
    }
    if (this.scope !== command.scope) this.clear();
    this.scope = command.scope;
    const ids = new Set(command.landmarks.map((record) => record.id));
    for (const [id, entry] of this.entries) {
      const next = command.landmarks.find((record) => record.id === id);
      if (
        !ids.has(id) ||
        !next ||
        next.kind !== entry.record.kind ||
        next.latitude !== entry.record.latitude ||
        next.longitude !== entry.record.longitude
      ) {
        entry.dispose();
        this.entries.delete(id);
      }
    }
    for (const record of command.landmarks) {
      if (this.entries.has(record.id)) continue;
      const group = new Group();
      const normal = routePosition(record.latitude, record.longitude, 1);
      group.position.copy(normal).multiplyScalar(2.008);
      group.quaternion.setFromUnitVectors(UP, normal);
      group.scale.setScalar(SIZE);
      // This locator also remains the fallback if procedural construction fails.
      const geometry = new RingGeometry(
        0.96,
        1,
        this.tier === "low" ? 16 : 32,
      ).rotateX(-Math.PI / 2);
      const material = new MeshBasicMaterial({ color: 0x4b8dff });
      const locator = new Mesh(geometry, material);
      locator.position.y = 0.015;
      locator.raycast = () => {};
      group.add(locator);
      let model: ReturnType<typeof createLandmarkModel> | undefined;
      try {
        model = createLandmarkModel(record.kind, this.tier === "low");
        group.add(model.group);
      } catch {
        // Learning and the text equivalent remain available.
      }
      const at =
        command.reveal?.id === record.id ? command.reveal.at : undefined;
      const startedAt =
        model &&
        !this.reducedMotion &&
        !suspended &&
        at !== undefined &&
        Number.isFinite(at) &&
        now >= at &&
        now - at < REVEAL_MS
          ? at
          : null;
      this.group.add(group);
      const materials: Material[] = [];
      group.traverse((child) => {
        if (child instanceof Mesh && !Array.isArray(child.material))
          materials.push(child.material);
      });
      this.entries.set(record.id, {
        record,
        group,
        startedAt,
        materials,
        locator,
        dispose: () => {
          group.removeFromParent();
          model?.dispose();
          geometry.dispose();
          material.dispose();
        },
      });
    }
    this.update(now);
  }

  /** No allocations in the render loop. Returns false after the one-shot reveal. */
  get revealing() {
    for (const entry of this.entries.values())
      if (entry.startedAt !== null) return true;
    return false;
  }

  update(now: number) {
    let active = false;
    for (const entry of this.entries.values()) {
      if (entry.startedAt === null) continue;
      const progress = Math.min(
        1,
        Math.max(0, (now - entry.startedAt) / REVEAL_MS),
      );
      entry.group.scale.setScalar(SIZE * (0.8 + 0.2 * progress));
      for (const material of entry.materials) {
        if (material.transparent !== progress < 1) {
          material.transparent = progress < 1;
          material.needsUpdate = true;
        }
        material.opacity = progress;
      }
      if (progress === 1) entry.startedAt = null;
      else active = true;
    }
    return active;
  }

  finishReveal() {
    this.update(Infinity);
  }

  setSelected(id: string | null) {
    for (const [key, entry] of this.entries) {
      entry.locator.scale.setScalar(key === id ? 1.35 : 1);
      entry.locator.material.color.setHex(key === id ? 0xf5f7ff : 0x4b8dff);
    }
  }

  /** Pointer-time projected bounds, with front-surface occlusion and touch tolerance. */
  hitTest(
    camera: PerspectiveCamera,
    rect: { left: number; top: number; width: number; height: number },
    x: number,
    y: number,
    tolerance: number,
  ): string | null {
    if (
      this.disposed ||
      !this.group.visible ||
      rect.width <= 0 ||
      rect.height <= 0
    )
      return null;
    this.group.updateWorldMatrix(true, true);
    camera.updateMatrixWorld();
    const cameraPosition = camera.getWorldPosition(new Vector3());
    let closest: string | null = null;
    let closestDistance = Infinity;
    for (const [id, entry] of this.entries) {
      if (!entry.group.visible) continue;
      const surface = entry.group.getWorldPosition(new Vector3());
      if (surface.dot(cameraPosition) <= surface.lengthSq()) continue;
      const box = new Box3().setFromObject(entry.group);
      let left = Infinity,
        right = -Infinity,
        top = Infinity,
        bottom = -Infinity;
      for (const bx of [box.min.x, box.max.x])
        for (const by of [box.min.y, box.max.y])
          for (const bz of [box.min.z, box.max.z]) {
            const point = new Vector3(bx, by, bz).project(camera);
            if (point.z < -1 || point.z > 1) continue;
            const px = rect.left + ((point.x + 1) / 2) * rect.width;
            const py = rect.top + ((1 - point.y) / 2) * rect.height;
            left = Math.min(left, px);
            right = Math.max(right, px);
            top = Math.min(top, py);
            bottom = Math.max(bottom, py);
          }
      if (
        x < left - tolerance ||
        x > right + tolerance ||
        y < top - tolerance ||
        y > bottom + tolerance
      )
        continue;
      const distance = Math.hypot(
        x - (left + right) / 2,
        y - (top + bottom) / 2,
      );
      if (distance < closestDistance) {
        closest = id;
        closestDistance = distance;
      }
    }
    return closest;
  }

  private valid(command: GlobeLandmarkCommand) {
    return (
      typeof command.scope === "string" &&
      command.scope.length > 0 &&
      command.landmarks.length <= 7 &&
      new Set(command.landmarks.map((record) => record.id)).size ===
        command.landmarks.length &&
      command.landmarks.every(
        (record) =>
          record.id === record.kind &&
          LANDMARK_KINDS.includes(record.kind) &&
          Number.isFinite(record.latitude) &&
          Math.abs(record.latitude) <= 90 &&
          Number.isFinite(record.longitude) &&
          Math.abs(record.longitude) <= 180,
      )
    );
  }

  private clear() {
    for (const entry of this.entries.values()) entry.dispose();
    this.entries.clear();
    this.scope = null;
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.clear();
    this.group.removeFromParent();
  }
}

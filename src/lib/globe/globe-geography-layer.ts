import {
  BufferGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  Line,
  LineBasicMaterial,
  LineDashedMaterial,
  Mesh,
  MeshBasicMaterial,
  Vector3,
  type PerspectiveCamera,
  type Material,
} from "three";
import {
  geographyLayerSchema,
  type GeographyLayerData,
  type GeographyLayerId,
} from "@/lib/geography/contracts";
import type { GlobeCapabilityTier } from "./globe-capabilities";
import { routePosition } from "./globe-route-layer";

type Label = { element: HTMLSpanElement; position: Vector3; width: number };
type Entry = {
  group: Group;
  resources: Set<BufferGeometry | Material>;
  labels: Label[];
  signature: string;
};

/** Static teaching geometry. Labels are projected only when the engine renders. */
export class GlobeGeographyLayer {
  readonly group = new Group();
  private entries = new Map<GeographyLayerId, Entry>();
  private disposed = false;
  private readonly point = new Vector3();
  private readonly eye = new Vector3();
  constructor(
    private readonly tier: GlobeCapabilityTier = "balanced",
    private readonly host?: HTMLElement,
  ) {}

  setLayers(layers: readonly GeographyLayerData[]) {
    if (this.disposed) return;
    const valid = new Map<GeographyLayerId, GeographyLayerData>();
    for (const candidate of layers.slice(0, 4)) {
      const result = geographyLayerSchema.safeParse(candidate);
      if (result.success) valid.set(result.data.id, result.data);
    }
    for (const [id, entry] of this.entries) {
      if (!valid.has(id) || JSON.stringify(valid.get(id)) !== entry.signature)
        this.remove(id);
    }
    for (const [id, data] of valid) {
      if (this.entries.has(id)) continue;
      const entry: Entry = {
        group: new Group(),
        resources: new Set(),
        labels: [],
        signature: JSON.stringify(data),
      };
      this.entries.set(id, entry);
      const own = <T extends BufferGeometry | Material>(resource: T): T => {
        entry.resources.add(resource);
        return resource;
      };
      const material = own(
        new LineBasicMaterial({
          color: id === "equator" || id === "mountains" ? 0x38bdf8 : 0x79a9ff,
          transparent: true,
          opacity: id === "time" ? 0.38 : 0.85,
          depthWrite: false,
        }),
      );
      const dashed = own(
        new LineDashedMaterial({
          color: 0x38bdf8,
          transparent: true,
          opacity: 0.7,
          dashSize: 0.045,
          gapSize: 0.025,
          depthWrite: false,
        }),
      );
      for (const record of data.lines) {
        const points: Vector3[] = [];
        for (let i = 0; i < record.points.length - 1; i++) {
          const from = record.points[i],
            to = record.points[i + 1];
          const steps = Math.max(
            1,
            Math.ceil(
              Math.max(Math.abs(to[0] - from[0]), Math.abs(to[1] - from[1])) /
                2,
            ),
          );
          for (let j = 0; j < steps; j++)
            points.push(
              routePosition(
                from[0] + ((to[0] - from[0]) * j) / steps,
                from[1] + ((to[1] - from[1]) * j) / steps,
                2.018,
              ),
            );
        }
        const last = record.points[record.points.length - 1];
        points.push(routePosition(last[0], last[1], 2.018));
        const line = new Line(
          own(new BufferGeometry().setFromPoints(points)),
          record.dashed ? dashed : material,
        );
        line.name = record.name;
        line.renderOrder = -4;
        line.computeLineDistances();
        entry.group.add(line);
      }
      for (const band of data.bands) {
        const vertices: number[] = [];
        const columns = this.tier === "low" ? 72 : 144;
        const rows = Math.ceil((band.north - band.south) / 3);
        for (let y = 0; y < rows; y++)
          for (let x = 0; x < columns; x++) {
            const south = band.south + ((band.north - band.south) * y) / rows;
            const north =
              band.south + ((band.north - band.south) * (y + 1)) / rows;
            const west = -180 + (360 * x) / columns,
              east = -180 + (360 * (x + 1)) / columns;
            const a = routePosition(south, west, 2.012),
              b = routePosition(north, west, 2.012),
              c = routePosition(north, east, 2.012),
              d = routePosition(south, east, 2.012);
            for (const p of [a, b, c, a, c, d]) vertices.push(p.x, p.y, p.z);
          }
        const mesh = new Mesh(
          own(
            new BufferGeometry().setAttribute(
              "position",
              new Float32BufferAttribute(vertices, 3),
            ),
          ),
          own(
            new MeshBasicMaterial({
              color: 0x4b8dff,
              transparent: true,
              opacity: band.opacity,
              depthWrite: false,
              side: DoubleSide,
            }),
          ),
        );
        mesh.renderOrder = -5;
        entry.group.add(mesh);
      }
      entry.group.traverse((object) => {
        object.raycast = () => {};
      });
      this.group.add(entry.group);
      if (this.host) {
        // Fewer solar labels on small devices; the complete table is always available.
        const stride = id === "time" ? (this.tier === "low" ? 4 : 2) : 1;
        data.labels.forEach((record, index) => {
          if (index % stride) return;
          const element = document.createElement("span");
          element.className = "geography-scene-label";
          element.setAttribute("aria-hidden", "true");
          element.textContent = record.text;
          element.hidden = true;
          this.host!.append(element);
          entry.labels.push({
            element,
            position: routePosition(...record.at, 2.05),
            width: record.text.length * 6.5 + 16,
          });
        });
      }
    }
  }

  updateLabels(camera: PerspectiveCamera, width: number, height: number) {
    this.group.updateWorldMatrix(true, false);
    camera.updateMatrixWorld();
    camera.getWorldPosition(this.eye);
    const occupied: { x: number; y: number; width: number }[] = [];
    for (const entry of this.entries.values())
      for (const label of entry.labels) {
        this.point.copy(label.position).applyMatrix4(this.group.matrixWorld);
        const front = this.point.dot(this.eye) > this.point.lengthSq();
        this.point.project(camera);
        const x = ((this.point.x + 1) * width) / 2,
          y = ((1 - this.point.y) * height) / 2;
        const visible =
          front &&
          this.point.z >= -1 &&
          this.point.z <= 1 &&
          x > label.width / 2 &&
          x < width - label.width / 2 &&
          y > 14 &&
          y < height - 14 &&
          !occupied.some(
            (other) =>
              Math.abs(other.y - y) < 25 &&
              Math.abs(other.x - x) < (other.width + label.width) / 2 + 8,
          );
        label.element.hidden = !visible;
        if (visible) {
          label.element.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%)`;
          occupied.push({ x, y, width: label.width });
        }
      }
  }
  get enabledIds() {
    return [...this.entries.keys()];
  }
  private remove(id: GeographyLayerId) {
    const entry = this.entries.get(id);
    if (!entry) return;
    entry.group.removeFromParent();
    for (const resource of entry.resources) resource.dispose();
    for (const label of entry.labels) label.element.remove();
    this.entries.delete(id);
  }
  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    for (const id of this.entries.keys()) this.remove(id);
    this.group.removeFromParent();
  }
}

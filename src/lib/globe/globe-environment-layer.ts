import {
  BackSide,
  BufferGeometry,
  Color,
  ConeGeometry,
  Group,
  InstancedMesh,
  Mesh,
  MeshBasicMaterial,
  Object3D,
  ShaderMaterial,
  SphereGeometry,
  Vector3,
  type Material,
} from "three";
import type { GlobeCapabilityTier } from "./globe-capabilities";
import { routePosition } from "./globe-route-layer";
import { SCENERY_CLOUDS, SCENERY_TERRAIN } from "./globe-environment-data";

export const SCENERY_CAPS = {
  low: { clouds: 0, terrain: 0 },
  balanced: { clouds: 8, terrain: 12 },
  high: { clouds: 12, terrain: 24 },
} as const;
type Location = { latitude: number; longitude: number };
const UP = new Vector3(0, 1, 0);
const CLEAR_SPACE_DOT = Math.cos((12 * Math.PI) / 180);

/** Static geometry only. The engine owns scheduling, zoom and lifetime. */
export class GlobeEnvironmentLayer {
  readonly group = new Group();
  private readonly terrain = new Group();
  private readonly resources = new Set<
    BufferGeometry | Material | InstancedMesh
  >();
  private disposed = false;
  private initialized = false;
  private exclusions: Vector3[] = [];
  private cloudMesh?: InstancedMesh;
  private mountainMesh?: InstancedMesh;
  private forestMesh?: InstancedMesh;
  private clouds = 0;
  private terrainCount = 0;
  constructor(readonly tier: GlobeCapabilityTier) {
    this.group.name = "illustrative-scenery";
    this.terrain.visible = false;
  }
  private own<T extends BufferGeometry | Material | InstancedMesh>(
    value: T,
  ): T {
    this.resources.add(value);
    return value;
  }
  initialize() {
    if (this.disposed || this.initialized || this.tier === "low") return;
    this.initialized = true;
    try {
      const shell = new Mesh(
        this.own(new SphereGeometry(2.09, 32, 16)),
        this.own(
          new ShaderMaterial({
            transparent: true,
            side: BackSide,
            depthWrite: false,
            uniforms: { glowColor: { value: new Color(0x4b8dff) } },
            vertexShader: `varying vec3 n; varying vec3 eye;
          void main(){ vec4 p=modelViewMatrix*vec4(position,1.0);
          n=normalize(normalMatrix*normal); eye=-p.xyz; gl_Position=projectionMatrix*p; }`,
            fragmentShader: `uniform vec3 glowColor; varying vec3 n; varying vec3 eye;
          void main(){ float rim=pow(1.0-abs(dot(normalize(n),normalize(eye))),4.0);
          gl_FragColor=vec4(glowColor,rim*0.12); }`,
          }),
        ),
      );
      shell.renderOrder = -8;
      this.group.add(shell);
      const cap = SCENERY_CAPS[this.tier];
      this.cloudMesh = this.own(
        new InstancedMesh(
          this.own(new SphereGeometry(1, 6, 4)),
          this.own(
            new MeshBasicMaterial({
              color: 0x9bbcff,
              transparent: true,
              opacity: 0.16,
              depthWrite: false,
            }),
          ),
          cap.clouds * 3,
        ),
      );
      this.cloudMesh.renderOrder = -7;
      const material = this.own(
        new MeshBasicMaterial({
          color: 0x6683b8,
          transparent: true,
          opacity: 0.72,
          depthWrite: false,
        }),
      );
      this.mountainMesh = this.own(
        new InstancedMesh(
          this.own(new ConeGeometry(0.024, 0.065, 4)),
          material,
          cap.terrain / 2,
        ),
      );
      this.forestMesh = this.own(
        new InstancedMesh(
          this.own(new ConeGeometry(0.017, 0.055, 5)),
          material,
          cap.terrain / 2,
        ),
      );
      this.mountainMesh.renderOrder = this.forestMesh.renderOrder = -6;
      this.terrain.add(this.mountainMesh, this.forestMesh);
      this.group.add(this.cloudMesh, this.terrain);
      this.group.traverse((object) => {
        object.raycast = () => {};
        object.frustumCulled = false;
      });
      this.populate();
    } catch (error) {
      this.dispose();
      throw error;
    }
  }
  /** Normalized camera distance: <=1 is the engine's close-view threshold. */
  updateZoom(zoom: number) {
    this.terrain.visible =
      !this.disposed &&
      this.initialized &&
      this.tier !== "low" &&
      Number.isFinite(zoom) &&
      zoom <= 1 &&
      zoom > 0;
  }
  setLandmarkClearSpace(locations: readonly Location[]) {
    if (this.disposed) return;
    this.exclusions = locations
      .filter(
        (p) =>
          Number.isFinite(p.latitude) &&
          Math.abs(p.latitude) <= 90 &&
          Number.isFinite(p.longitude) &&
          Math.abs(p.longitude) <= 180,
      )
      .slice(0, 64)
      .map((p) => routePosition(p.latitude, p.longitude, 1));
    if (this.initialized) this.populate();
  }
  private allowed(latitude: number, longitude: number) {
    const point = routePosition(latitude, longitude, 1);
    return !this.exclusions.some(
      (normal) => normal.dot(point) > CLEAR_SPACE_DOT,
    );
  }
  private populate() {
    if (!this.cloudMesh || !this.mountainMesh || !this.forestMesh) return;
    const cap = SCENERY_CAPS[this.tier];
    const dummy = new Object3D();
    let clouds = 0,
      mountains = 0,
      forests = 0;
    for (const [latitude, longitude] of SCENERY_CLOUDS.slice(0, cap.clouds)) {
      if (!this.allowed(latitude, longitude)) continue;
      for (let lobe = 0; lobe < 3; lobe++) {
        const normal = routePosition(
          latitude + (lobe === 1 ? 0.35 : 0),
          longitude + (lobe - 1) * 1.1,
          1,
        );
        dummy.position.copy(normal).multiplyScalar(2.055);
        dummy.quaternion.setFromUnitVectors(UP, normal);
        dummy.scale.set(0.045, 0.014 + (lobe === 1 ? 0.005 : 0), 0.028);
        dummy.updateMatrix();
        this.cloudMesh.setMatrixAt(clouds * 3 + lobe, dummy.matrix);
      }
      clouds++;
    }
    for (const place of SCENERY_TERRAIN.slice(0, cap.terrain / 3)) {
      if (!this.allowed(place.latitude, place.longitude)) continue;
      for (let instance = 0; instance < 3; instance++) {
        const normal = routePosition(
          place.latitude + (instance - 1) * 0.65,
          place.longitude + (instance - 1) * 0.9,
          1,
        );
        dummy.position.copy(normal).multiplyScalar(2.035);
        dummy.quaternion.setFromUnitVectors(UP, normal);
        dummy.scale.setScalar(instance === 1 ? 1 : 0.72);
        dummy.updateMatrix();
        const mesh =
          place.kind === "mountain" ? this.mountainMesh : this.forestMesh;
        mesh.setMatrixAt(
          place.kind === "mountain" ? mountains++ : forests++,
          dummy.matrix,
        );
      }
    }
    this.cloudMesh.count = clouds * 3;
    this.mountainMesh.count = mountains;
    this.forestMesh.count = forests;
    for (const mesh of [this.cloudMesh, this.mountainMesh, this.forestMesh])
      mesh.instanceMatrix.needsUpdate = true;
    this.clouds = clouds;
    this.terrainCount = mountains + forests;
  }
  get atmosphereCount() {
    return this.initialized && !this.disposed && this.tier !== "low" ? 1 : 0;
  }
  get cloudCount() {
    return this.clouds;
  }
  get visibleTerrainCount() {
    return this.terrain.visible ? this.terrainCount : 0;
  }
  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.group.removeFromParent();
    for (const resource of this.resources) resource.dispose();
    this.resources.clear();
    this.group.clear();
    this.terrain.clear();
    this.exclusions = [];
    this.clouds = this.terrainCount = 0;
    this.terrain.visible = false;
  }
}

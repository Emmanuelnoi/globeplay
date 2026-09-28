import {
  ACESFilmicToneMapping,
  AdditiveBlending,
  AmbientLight,
  BackSide,
  BufferGeometry,
  Color,
  DirectionalLight,
  Float32BufferAttribute,
  Group,
  Line,
  LineBasicMaterial,
  LinearSRGBColorSpace,
  Mesh,
  MeshStandardMaterial,
  PerspectiveCamera,
  Points,
  PointsMaterial,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  SRGBColorSpace,
  Texture,
  TextureLoader,
  Vector3,
  WebGLRenderer,
} from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";

import type {
  GlobeEngineController,
  GlobeEngineOptions,
  GlobeViewSnapshot,
} from "./globe-engine.types";
import { WebGLUnavailableError } from "./globe-engine.types";

export { WebGLUnavailableError } from "./globe-engine.types";

const EARTH_RADIUS = 2;
const INITIAL_CAMERA_DISTANCE = 6.05;
const MIN_CAMERA_DISTANCE = 3.6;
const MAX_CAMERA_DISTANCE = 8.5;

function supportsWebGL() {
  try {
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("webgl2") ?? canvas.getContext("webgl");
    context?.getExtension("WEBGL_lose_context")?.loseContext();
    return Boolean(context);
  } catch {
    return false;
  }
}

function createStarfield() {
  const positions: number[] = [];
  const colors: number[] = [];
  const color = new Color();
  let seed = 0x47504c59;

  const random = () => {
    seed = (1664525 * seed + 1013904223) >>> 0;
    return seed / 0x1_0000_0000;
  };

  for (let index = 0; index < 720; index += 1) {
    const radius = 14 + random() * 18;
    const theta = random() * Math.PI * 2;
    const phi = Math.acos(2 * random() - 1);
    positions.push(
      radius * Math.sin(phi) * Math.cos(theta),
      radius * Math.cos(phi),
      radius * Math.sin(phi) * Math.sin(theta),
    );
    color.setHSL(0.61, 0.2, 0.55 + random() * 0.4);
    colors.push(color.r, color.g, color.b);
  }

  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new Float32BufferAttribute(colors, 3));

  return new Points(
    geometry,
    new PointsMaterial({
      size: 0.045,
      sizeAttenuation: true,
      transparent: true,
      opacity: 0.72,
      vertexColors: true,
    }),
  );
}

function createOrbitalGrid() {
  const group = new Group();
  const material = new LineBasicMaterial({
    color: 0x79a9ff,
    transparent: true,
    opacity: 0.13,
  });
  const segments = 96;

  for (let latitude = -60; latitude <= 60; latitude += 30) {
    const latitudeRadians = (latitude * Math.PI) / 180;
    const ringRadius = EARTH_RADIUS * Math.cos(latitudeRadians);
    const y = EARTH_RADIUS * Math.sin(latitudeRadians);
    const points: Vector3[] = [];
    for (let index = 0; index <= segments; index += 1) {
      const angle = (index / segments) * Math.PI * 2;
      points.push(
        new Vector3(
          Math.cos(angle) * ringRadius,
          y,
          Math.sin(angle) * ringRadius,
        ),
      );
    }
    group.add(new Line(new BufferGeometry().setFromPoints(points), material));
  }

  for (let longitude = 0; longitude < 180; longitude += 30) {
    const longitudeRadians = (longitude * Math.PI) / 180;
    const points: Vector3[] = [];
    for (let index = 0; index <= segments; index += 1) {
      const latitude = -Math.PI / 2 + (index / segments) * Math.PI;
      points.push(
        new Vector3(
          EARTH_RADIUS * Math.cos(latitude) * Math.sin(longitudeRadians),
          EARTH_RADIUS * Math.sin(latitude),
          EARTH_RADIUS * Math.cos(latitude) * Math.cos(longitudeRadians),
        ),
      );
    }
    group.add(new Line(new BufferGeometry().setFromPoints(points), material));
  }

  return group;
}

function createAtmosphere() {
  return new Mesh(
    new SphereGeometry(EARTH_RADIUS * 1.045, 64, 64),
    new ShaderMaterial({
      transparent: true,
      side: BackSide,
      blending: AdditiveBlending,
      depthWrite: false,
      uniforms: {
        glowColor: { value: new Color(0x4b8dff) },
      },
      vertexShader: `
        varying vec3 vNormal;
        varying vec3 vWorldPosition;
        void main() {
          vNormal = normalize(normalMatrix * normal);
          vec4 worldPosition = modelMatrix * vec4(position, 1.0);
          vWorldPosition = worldPosition.xyz;
          gl_Position = projectionMatrix * viewMatrix * worldPosition;
        }
      `,
      fragmentShader: `
        uniform vec3 glowColor;
        varying vec3 vNormal;
        varying vec3 vWorldPosition;
        void main() {
          vec3 viewDirection = normalize(cameraPosition - vWorldPosition);
          float rim = pow(1.0 - max(dot(vNormal, viewDirection), 0.0), 3.4);
          gl_FragColor = vec4(glowColor, rim * 0.62);
        }
      `,
    }),
  );
}

export class GlobeEngine implements GlobeEngineController {
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(42, 1, 0.1, 100);
  private readonly textureLoader = new TextureLoader();
  private renderer: WebGLRenderer | null = null;
  private controls: OrbitControls | null = null;
  private animationFrame: number | null = null;
  private disposed = false;
  private needsRender = true;
  private earthTexture: Texture | null = null;

  constructor(
    private readonly container: HTMLElement,
    private readonly options: GlobeEngineOptions,
  ) {}

  async initialize() {
    if (!supportsWebGL()) throw new WebGLUnavailableError();

    const renderer = new WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: "high-performance",
    });
    this.renderer = renderer;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = SRGBColorSpace;
    renderer.toneMapping = ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.setClearColor(0x020617, 0);
    renderer.domElement.className = "globe-canvas";
    renderer.domElement.setAttribute("role", "img");
    renderer.domElement.setAttribute(
      "aria-label",
      "Interactive 3D globe centered on Africa and Europe",
    );
    renderer.domElement.setAttribute("aria-describedby", "globe-instructions");
    this.container.appendChild(renderer.domElement);

    this.scene.add(createStarfield());
    this.camera.position.set(0, 0.15, INITIAL_CAMERA_DISTANCE);

    const controls = new OrbitControls(this.camera, renderer.domElement);
    this.controls = controls;
    controls.enableDamping = true;
    controls.dampingFactor = 0.055;
    controls.enablePan = false;
    controls.minDistance = MIN_CAMERA_DISTANCE;
    controls.maxDistance = MAX_CAMERA_DISTANCE;
    controls.rotateSpeed = 0.45;
    controls.zoomSpeed = 0.7;
    controls.autoRotate = false;
    controls.autoRotateSpeed = 0.32;
    controls.addEventListener("change", this.requestRender);
    controls.addEventListener("end", this.publishView);

    const earthGeometry = new SphereGeometry(EARTH_RADIUS, 96, 64);
    let earthTexture: Texture | null = null;
    try {
      earthTexture = await this.textureLoader.loadAsync(
        "/assets/textures/earthbump1k.jpg",
      );
      earthTexture.colorSpace = LinearSRGBColorSpace;
      earthTexture.anisotropy = Math.min(
        8,
        renderer.capabilities.getMaxAnisotropy(),
      );
      this.earthTexture = earthTexture;
    } catch {
      // The procedural material still provides a usable globe without texture.
    }

    if (this.disposed) {
      earthTexture?.dispose();
      return;
    }

    const earth = new Mesh(
      earthGeometry,
      new MeshStandardMaterial({
        map: earthTexture,
        bumpMap: earthTexture,
        bumpScale: 0.085,
        color: 0x316fcf,
        emissive: 0x06142d,
        emissiveIntensity: 0.38,
        roughness: 0.78,
        metalness: 0.04,
      }),
    );
    earth.rotation.y = -1.94;
    this.scene.add(earth, createOrbitalGrid(), createAtmosphere());

    this.scene.add(new AmbientLight(0x8ca9d8, 0.72));
    const sunlight = new DirectionalLight(0xdce8ff, 3.2);
    sunlight.position.set(-4, 3.5, 5);
    this.scene.add(sunlight);
    const rimLight = new DirectionalLight(0x2563eb, 1.4);
    rimLight.position.set(4, -2, -4);
    this.scene.add(rimLight);

    this.resize();
    this.options.onReady?.();
    this.publishView();
    this.animate();
  }

  resize() {
    if (!this.renderer) return;
    const { width, height } = this.container.getBoundingClientRect();
    if (width < 1 || height < 1) return;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);
    this.requestRender();
  }

  setAutoRotate(enabled: boolean) {
    if (!this.controls) return;
    this.controls.autoRotate = enabled && !this.options.reducedMotion;
    this.requestRender();
  }

  zoomBy(factor: number) {
    if (!this.controls) return;
    const distance = this.camera.position.length();
    const nextDistance = Math.min(
      MAX_CAMERA_DISTANCE,
      Math.max(MIN_CAMERA_DISTANCE, distance * factor),
    );
    this.camera.position.setLength(nextDistance);
    this.controls.update();
    this.publishView();
  }

  resetView() {
    if (!this.controls) return;
    this.camera.position.set(0, 0.15, INITIAL_CAMERA_DISTANCE);
    this.controls.target.set(0, 0, 0);
    this.controls.update();
    this.publishView();
  }

  dispose() {
    this.disposed = true;
    if (this.animationFrame !== null) {
      cancelAnimationFrame(this.animationFrame);
      this.animationFrame = null;
    }
    this.controls?.removeEventListener("change", this.requestRender);
    this.controls?.removeEventListener("end", this.publishView);
    this.controls?.dispose();
    this.scene.traverse((object) => {
      if (!(
        object instanceof Mesh ||
        object instanceof Line ||
        object instanceof Points
      )) {
        return;
      }
      object.geometry.dispose();
      const materials = Array.isArray(object.material)
        ? object.material
        : [object.material];
      materials.forEach((material) => material.dispose());
    });
    this.earthTexture?.dispose();
    this.renderer?.dispose();
    this.renderer?.domElement.remove();
    this.renderer = null;
    this.controls = null;
  }

  private readonly animate = () => {
    if (this.disposed || !this.renderer || !this.controls) return;
    this.animationFrame = requestAnimationFrame(this.animate);
    const cameraChanged = this.controls.update();
    if (this.needsRender || cameraChanged || this.controls.autoRotate) {
      this.renderer.render(this.scene, this.camera);
      this.needsRender = false;
    }
  };

  private readonly requestRender = () => {
    this.needsRender = true;
  };

  private readonly publishView = () => {
    if (!this.options.onViewChange) return;
    const sphericalPosition = this.camera.position.clone().normalize();
    const latitude = Math.asin(sphericalPosition.y) * (180 / Math.PI);
    const longitude =
      Math.atan2(sphericalPosition.x, sphericalPosition.z) * (180 / Math.PI);
    const snapshot: GlobeViewSnapshot = {
      latitude,
      longitude,
      distance: this.camera.position.length(),
    };
    this.options.onViewChange(snapshot);
  };
}

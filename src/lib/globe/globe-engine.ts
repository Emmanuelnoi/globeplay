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
  LineSegments,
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
  TextureLoader,
  Vector3,
  WebGLRenderer,
} from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";

import {
  detectGlobeCapabilities,
  type GlobeCapabilities,
} from "./globe-capabilities";
import type {
  GlobeEngineController,
  GlobeEngineOptions,
  GlobeViewSnapshot,
} from "./globe-engine.types";
import { WebGLUnavailableError } from "./globe-engine.types";
import { GlobeResourceRegistry } from "./globe-resource-registry";
import { loadGlobeBoundaries } from "./globe-geography-loader";
import type {
  GlobeBoundaryData,
  GlobePerformanceSample,
} from "./globe-geography.types";
import { GlobeRenderScheduler } from "./globe-render-scheduler";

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

function createStarfield(registry: GlobeResourceRegistry, starCount: number) {
  const positions: number[] = [];
  const colors: number[] = [];
  const color = new Color();
  let seed = 0x47504c59;

  const random = () => {
    seed = (1664525 * seed + 1013904223) >>> 0;
    return seed / 0x1_0000_0000;
  };

  for (let index = 0; index < starCount; index += 1) {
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

  const geometry = registry.track(new BufferGeometry());
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new Float32BufferAttribute(colors, 3));

  const material = registry.track(
    new PointsMaterial({
      size: 0.045,
      sizeAttenuation: true,
      transparent: true,
      opacity: 0.72,
      vertexColors: true,
    }),
  );
  return new Points(geometry, material);
}

function createOrbitalGrid(registry: GlobeResourceRegistry, segments: number) {
  const group = new Group();
  const material = registry.track(
    new LineBasicMaterial({
      color: 0x79a9ff,
      transparent: true,
      opacity: 0.13,
    }),
  );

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
    const geometry = registry.track(new BufferGeometry().setFromPoints(points));
    group.add(new Line(geometry, material));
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
    const geometry = registry.track(new BufferGeometry().setFromPoints(points));
    group.add(new Line(geometry, material));
  }

  return group;
}

function createAtmosphere(
  registry: GlobeResourceRegistry,
  capabilities: GlobeCapabilities,
) {
  const geometry = registry.track(
    new SphereGeometry(
      EARTH_RADIUS * 1.045,
      capabilities.sphereSegments,
      capabilities.sphereRows,
    ),
  );
  const material = registry.track(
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
  return new Mesh(geometry, material);
}

function createCountryBoundaries(
  registry: GlobeResourceRegistry,
  boundaryData: GlobeBoundaryData,
) {
  const geometry = registry.track(new BufferGeometry());
  geometry.setAttribute(
    "position",
    new Float32BufferAttribute(boundaryData.positions, 3),
  );
  const material = registry.track(
    new LineBasicMaterial({
      color: 0x9bbcff,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
    }),
  );
  return new LineSegments(geometry, material);
}

export class GlobeEngine implements GlobeEngineController {
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(42, 1, 0.1, 100);
  private readonly textureLoader = new TextureLoader();
  private readonly resources = new GlobeResourceRegistry();
  private renderer: WebGLRenderer | null = null;
  private controls: OrbitControls | null = null;
  private scheduler: GlobeRenderScheduler | null = null;
  private disposed = false;
  private initialized = false;
  private needsRender = true;
  private recoveringContext = false;
  private contextLost = false;
  private documentHidden = document.hidden;
  private renderCount = 0;
  private sampleStartedAt = 0;
  private sampleFrames = 0;
  private lastFrameTimeMs = 0;
  private qualityTier = "unknown";

  constructor(
    private readonly container: HTMLElement,
    private readonly options: GlobeEngineOptions,
  ) {}

  async initialize() {
    if (this.disposed) throw new Error("Cannot initialize a disposed globe");
    if (this.initialized) return;
    this.initialized = true;
    if (!supportsWebGL()) throw new WebGLUnavailableError();

    const capabilities = detectGlobeCapabilities();
    this.qualityTier = capabilities.tier;
    const renderer = this.resources.track(
      new WebGLRenderer({
        antialias: capabilities.antialias,
        alpha: true,
        powerPreference: "high-performance",
      }),
    );
    this.renderer = renderer;
    renderer.setPixelRatio(capabilities.pixelRatio);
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
    renderer.domElement.dataset.qualityTier = capabilities.tier;
    renderer.domElement.dataset.renderCount = "0";
    this.container
      .querySelectorAll(":scope > canvas.globe-canvas")
      .forEach((canvas) => canvas.remove());
    this.container.appendChild(renderer.domElement);
    renderer.domElement.addEventListener(
      "webglcontextlost",
      this.handleContextLost,
    );
    renderer.domElement.addEventListener(
      "webglcontextrestored",
      this.handleContextRestored,
    );
    this.resources.addCleanup(() => {
      renderer.domElement.removeEventListener(
        "webglcontextlost",
        this.handleContextLost,
      );
      renderer.domElement.removeEventListener(
        "webglcontextrestored",
        this.handleContextRestored,
      );
      renderer.forceContextLoss();
      renderer.domElement.remove();
    });

    this.scene.add(createStarfield(this.resources, capabilities.starCount));
    this.camera.position.set(0, 0.15, INITIAL_CAMERA_DISTANCE);

    const controls = this.resources.track(
      new OrbitControls(this.camera, renderer.domElement),
    );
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
    this.resources.addCleanup(() => {
      controls.removeEventListener("change", this.requestRender);
      controls.removeEventListener("end", this.publishView);
    });

    const scheduler = new GlobeRenderScheduler(this.renderFrame);
    this.scheduler = scheduler;
    this.resources.addCleanup(() => scheduler.dispose());
    this.observeVisibility();

    const earthGeometry = this.resources.track(
      new SphereGeometry(
        EARTH_RADIUS,
        capabilities.sphereSegments,
        capabilities.sphereRows,
      ),
    );
    const geographyAbortController = new AbortController();
    this.resources.addCleanup(() => geographyAbortController.abort());
    const earthTexturePromise = this.textureLoader
      .loadAsync("/assets/textures/earthbump1k.jpg")
      .then((texture) => this.resources.track(texture))
      .catch(() => null);
    const boundariesPromise = loadGlobeBoundaries({
      url: "/data/world-50m.topo.json",
      radius: EARTH_RADIUS * 1.0025,
      signal: geographyAbortController.signal,
      onProgress: this.options.onLoadProgress,
    }).catch(() => null);
    const [earthTexture, boundaryData] = await Promise.all([
      earthTexturePromise,
      boundariesPromise,
    ]);

    if (earthTexture) {
      earthTexture.colorSpace = LinearSRGBColorSpace;
      earthTexture.anisotropy = Math.min(
        8,
        renderer.capabilities.getMaxAnisotropy(),
      );
    }

    if (this.disposed) {
      return;
    }

    const earthMaterial = this.resources.track(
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
    const earth = new Mesh(earthGeometry, earthMaterial);
    const earthGroup = new Group();
    earthGroup.rotation.y = -1.94;
    earthGroup.add(earth);
    if (boundaryData) {
      earthGroup.add(createCountryBoundaries(this.resources, boundaryData));
      renderer.domElement.dataset.boundarySource = boundaryData.source;
      renderer.domElement.dataset.countryCount = String(
        boundaryData.countryCount,
      );
      renderer.domElement.dataset.boundarySegments = String(
        boundaryData.segmentCount,
      );
    } else {
      renderer.domElement.dataset.boundarySource = "unavailable";
    }
    this.scene.add(
      earthGroup,
      createOrbitalGrid(this.resources, capabilities.sphereSegments),
      createAtmosphere(this.resources, capabilities),
    );

    this.scene.add(new AmbientLight(0x8ca9d8, 0.72));
    const sunlight = new DirectionalLight(0xdce8ff, 3.2);
    sunlight.position.set(-4, 3.5, 5);
    this.scene.add(sunlight);
    const rimLight = new DirectionalLight(0x2563eb, 1.4);
    rimLight.position.set(4, -2, -4);
    this.scene.add(rimLight);

    this.observeContainer();
    this.resize();
    this.options.onLoadProgress?.({ stage: "ready", progress: 1 });
    this.options.onReady?.();
    this.publishView();
    this.requestRender();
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
    if (this.disposed) return;
    this.disposed = true;
    this.scene.clear();
    this.resources.dispose();
    this.renderer = null;
    this.controls = null;
    this.scheduler = null;
  }

  private readonly renderFrame = (time: number) => {
    if (this.disposed || !this.renderer || !this.controls) return false;
    const frameStartedAt = performance.now();
    const cameraChanged = this.controls.update();
    if (this.needsRender || cameraChanged || this.controls.autoRotate) {
      this.renderer.render(this.scene, this.camera);
      this.renderCount += 1;
      this.renderer.domElement.dataset.renderCount = String(this.renderCount);
      this.needsRender = false;
      this.lastFrameTimeMs = performance.now() - frameStartedAt;
      this.sampleFrames += 1;
      if (this.recoveringContext) {
        this.recoveringContext = false;
        this.options.onLifecycleChange?.("ready");
      }
    }
    const continueRendering = cameraChanged || this.controls.autoRotate;
    this.publishPerformanceSample(time, continueRendering ? "active" : "idle");
    return continueRendering;
  };

  private observeContainer() {
    if (typeof ResizeObserver === "function") {
      const observer = new ResizeObserver(() => this.resize());
      observer.observe(this.container);
      this.resources.addCleanup(() => observer.disconnect());
      return;
    }

    const handleResize = () => this.resize();
    window.addEventListener("resize", handleResize, { passive: true });
    this.resources.addCleanup(() =>
      window.removeEventListener("resize", handleResize),
    );
  }

  private observeVisibility() {
    document.addEventListener("visibilitychange", this.handleVisibilityChange);
    this.resources.addCleanup(() =>
      document.removeEventListener(
        "visibilitychange",
        this.handleVisibilityChange,
      ),
    );
    this.updateSchedulerSuspension();
  }

  private readonly handleContextLost = (event: Event) => {
    event.preventDefault();
    if (this.disposed) return;
    this.contextLost = true;
    this.updateSchedulerSuspension();
    this.options.onLifecycleChange?.("context-lost");
  };

  private readonly handleContextRestored = () => {
    if (this.disposed || !this.renderer) return;
    this.contextLost = false;
    this.updateSchedulerSuspension();
    this.options.onLifecycleChange?.("recovering");
    this.recoveringContext = true;
    this.renderer.resetState();
    this.resize();
    this.requestRender();
  };

  private readonly requestRender = () => {
    this.needsRender = true;
    this.scheduler?.invalidate();
  };

  private readonly handleVisibilityChange = () => {
    this.documentHidden = document.hidden;
    this.updateSchedulerSuspension();
    if (!this.documentHidden) this.requestRender();
  };

  private updateSchedulerSuspension() {
    const suspended = this.documentHidden || this.contextLost;
    this.scheduler?.setSuspended(suspended);
    if (suspended) this.publishSuspendedSample();
  }

  private publishPerformanceSample(
    time: number,
    mode: GlobePerformanceSample["mode"],
  ) {
    if (!this.options.onPerformanceSample || !this.renderer) return;
    if (this.sampleStartedAt === 0) this.sampleStartedAt = time;
    const elapsed = time - this.sampleStartedAt;
    if (mode === "active" && elapsed < 750) return;

    this.options.onPerformanceSample({
      mode,
      framesPerSecond:
        elapsed > 0 ? Math.round((this.sampleFrames * 1_000) / elapsed) : 0,
      frameTimeMs: this.lastFrameTimeMs,
      drawCalls: this.renderer.info.render.calls,
      triangles: this.renderer.info.render.triangles,
      qualityTier: this.qualityTier,
    });
    this.sampleStartedAt = time;
    this.sampleFrames = 0;
  }

  private publishSuspendedSample() {
    if (!this.options.onPerformanceSample || !this.renderer) return;
    this.options.onPerformanceSample({
      mode: "suspended",
      framesPerSecond: 0,
      frameTimeMs: this.lastFrameTimeMs,
      drawCalls: this.renderer.info.render.calls,
      triangles: this.renderer.info.render.triangles,
      qualityTier: this.qualityTier,
    });
  }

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

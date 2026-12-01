import { GlobeFlightLayer } from "./globe-flight-layer";
import type {
  GlobeFlightCommand,
  FlightEndReason,
  FlightResources,
} from "./globe-flight.types";
import {
  ACESFilmicToneMapping,
  AmbientLight,
  BufferGeometry,
  Color,
  DirectionalLight,
  Float32BufferAttribute,
  Group,
  Line,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshStandardMaterial,
  PerspectiveCamera,
  Points,
  PointsMaterial,
  Scene,
  SphereGeometry,
  SRGBColorSpace,
  TextureLoader,
  Vector3,
  WebGLRenderer,
} from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { getCountryById } from "@/lib/countries/country-catalog";
import {
  countryPosition,
  GlobeCountryInteraction,
} from "./globe-country-interaction";

import {
  detectGlobeCapabilities,
  globeEarthTextureUrl,
  type GlobeCapabilities,
} from "./globe-capabilities";
import type {
  GlobeEngineController,
  GlobeEngineOptions,
  GlobeViewSnapshot,
  GlobeRouteCommand,
} from "./globe-engine.types";
import { WebGLUnavailableError } from "./globe-engine.types";
import { GlobeResourceRegistry } from "./globe-resource-registry";
import { loadGlobeBoundaries } from "./globe-geography-loader";
import type {
  GlobeBoundaryData,
  GlobePerformanceSample,
} from "./globe-geography.types";
import { GlobeRenderScheduler } from "./globe-render-scheduler";
import { GlobeInitializationProgress } from "./globe-initialization-progress";
import { globeView } from "./globe-view";
import {
  GlobeRouteLayer,
  routeArc,
  routePosition,
  validRouteCommand,
} from "./globe-route-layer";
import { GlobeLandmarkLayer } from "./globe-landmark-layer";
import { GlobeGeographyLayer } from "./globe-geography-layer";
import { GlobeEnvironmentLayer } from "./globe-environment-layer";
import type { SceneryCommand } from "./globe-environment.types";
import type { GeographyLayerData } from "@/lib/geography/contracts";
import type {
  GlobeLandmarkCommand,
  DiscoverySceneCommand,
  LandmarkSceneCommand,
} from "./globe-landmark.types";

export { WebGLUnavailableError } from "./globe-engine.types";

const EARTH_RADIUS = 2;
const ATMOSPHERE_RADIUS = EARTH_RADIUS * 1.045;
const CAMERA_VERTICAL_FIELD_OF_VIEW = 42;
const GLOBE_FRAME_SAFETY_MARGIN = 1.02;
const INITIAL_CAMERA_DISTANCE = 6.05;
const FULL_GLOBE_MIN_CAMERA_DISTANCE =
  (ATMOSPHERE_RADIUS /
    Math.sin((CAMERA_VERTICAL_FIELD_OF_VIEW * Math.PI) / 360)) *
  GLOBE_FRAME_SAFETY_MARGIN;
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

function createCountryBoundaries(
  registry: GlobeResourceRegistry,
  boundaryData: GlobeBoundaryData,
  capabilities: GlobeCapabilities,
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
      opacity:
        capabilities.tier === "low"
          ? 0.2
          : capabilities.tier === "balanced"
            ? 0.24
            : 0.27,
      depthWrite: false,
    }),
  );
  return new LineSegments(geometry, material);
}

export class GlobeEngine implements GlobeEngineController {
  private initializationProgress: GlobeInitializationProgress | null = null;
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(
    CAMERA_VERTICAL_FIELD_OF_VIEW,
    1,
    0.1,
    100,
  );
  private readonly textureLoader = new TextureLoader();
  private readonly resources = new GlobeResourceRegistry();
  private renderer: WebGLRenderer | null = null;
  private controls: OrbitControls | null = null;
  private scheduler: GlobeRenderScheduler | null = null;
  private earthGroup: Group | null = null;
  private capabilities: GlobeCapabilities | null = null;
  private geographyAbortController: AbortController | null = null;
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
  private lastActiveFramesPerSecond = 0;
  private qualityTier = "unknown";
  private countryInteraction: GlobeCountryInteraction | null = null;
  private routeLayer: GlobeRouteLayer | null = null;
  private routeFocusKey: string | null = null;
  private landmarkLayer: GlobeLandmarkLayer | null = null;
  private teachingLayer: GlobeGeographyLayer | null = null;
  private environmentLayer: GlobeEnvironmentLayer | null = null;
  private sceneryCommand: SceneryCommand = {
    preference: "auto",
    visible: false,
  };
  private sceneryLandmarks: readonly { latitude: number; longitude: number }[] =
    [];
  private discoveryCommand: DiscoverySceneCommand | null = null;
  private flightLayer: GlobeFlightLayer | null = null;
  private flightPublishedAt = -Infinity;
  private flightWasHidden = false;
  private readonly flightCameraPosition = new Vector3();
  private routeTween: {
    points: Vector3[];
    to: Vector3;
    startedAt: number;
  } | null = null;

  constructor(
    private readonly container: HTMLElement,
    private readonly options: GlobeEngineOptions,
  ) {}

  private get minimumCameraDistance() {
    if (this.camera.aspect <= 1) return FULL_GLOBE_MIN_CAMERA_DISTANCE;
    const verticalHalfFieldOfView =
      (CAMERA_VERTICAL_FIELD_OF_VIEW * Math.PI) / 360;
    const horizontalHalfFieldOfView = Math.atan(
      Math.tan(verticalHalfFieldOfView) * this.camera.aspect,
    );
    return (
      (ATMOSPHERE_RADIUS / Math.sin(horizontalHalfFieldOfView)) *
      GLOBE_FRAME_SAFETY_MARGIN
    );
  }

  async initialize() {
    if (this.disposed) throw new Error("Cannot initialize a disposed globe");
    if (this.initialized) return;
    this.initialized = true;
    this.initializationProgress = new GlobeInitializationProgress(
      (progress) => {
        if (!this.disposed) this.options.onLoadProgress?.(progress);
      },
    );
    this.initializationProgress.start();
    if (!supportsWebGL()) throw new WebGLUnavailableError();

    const capabilities = detectGlobeCapabilities();
    this.capabilities = capabilities;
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
      "Interactive 3D globe. Select a country or use search to inspect its facts.",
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
    controls.minDistance = this.minimumCameraDistance;
    controls.maxDistance = MAX_CAMERA_DISTANCE;
    controls.rotateSpeed = 0.45;
    controls.zoomSpeed = 0.7;
    controls.autoRotate = false;
    controls.autoRotateSpeed = 0.32;
    controls.addEventListener("change", this.requestRender);
    controls.addEventListener("end", this.publishView);
    controls.addEventListener("start", this.cancelRouteAnimation);
    controls.addEventListener("start", this.releaseFlightCamera);
    this.resources.addCleanup(() => {
      controls.removeEventListener("change", this.requestRender);
      controls.removeEventListener("end", this.publishView);
      controls.removeEventListener("start", this.cancelRouteAnimation);
      controls.removeEventListener("start", this.releaseFlightCamera);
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
    const earthTexturePromise = this.textureLoader
      .loadAsync(globeEarthTextureUrl(capabilities.tier))
      .then((texture) => this.resources.track(texture))
      .catch(() => null)
      .finally(() => this.initializationProgress?.textureSettled());
    const earthBumpTexturePromise = this.textureLoader
      .loadAsync("/textures/earthbump1k.jpg")
      .then((texture) => this.resources.track(texture))
      .catch(() => null)
      .finally(() => this.initializationProgress?.textureSettled());
    const boundariesPromise = this.loadBoundaryData();
    const [earthTexture, earthBumpTexture, boundaryData] = await Promise.all([
      earthTexturePromise,
      earthBumpTexturePromise,
      boundariesPromise,
    ]);

    if (earthTexture) {
      earthTexture.colorSpace = SRGBColorSpace;
      earthTexture.anisotropy = Math.min(
        8,
        renderer.capabilities.getMaxAnisotropy(),
      );
    }
    if (earthBumpTexture) {
      earthBumpTexture.anisotropy = Math.min(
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
        bumpMap: earthBumpTexture,
        bumpScale: 0.055,
        color: 0x6683b8,
        emissive: 0x07152b,
        emissiveIntensity: 0.42,
        roughness: 0.84,
        metalness: 0.02,
      }),
    );
    const earth = new Mesh(earthGeometry, earthMaterial);
    const earthGroup = new Group();
    this.earthGroup = earthGroup;
    earthGroup.rotation.y = -1.94;
    earthGroup.add(earth);
    this.countryInteraction = new GlobeCountryInteraction({
      canvas: renderer.domElement,
      camera: this.camera,
      earth,
      group: earthGroup,
      onBeforeSelect: this.pickDiscovery,
      resources: this.resources,
      invalidate: this.requestRender,
      onSelect: this.options.onCountrySelect,
      onHover: this.options.onCountryHover,
    });
    if (boundaryData) {
      this.attachCountryBoundaries(boundaryData);
      this.options.onGeographyState?.("ready");
    } else {
      renderer.domElement.dataset.boundarySource = "unavailable";
      this.options.onGeographyState?.("unavailable");
    }
    this.scene.add(
      earthGroup,
      createOrbitalGrid(this.resources, capabilities.sphereSegments),
    );

    // Uniform fill keeps geography readable on the side facing away from the sun.
    this.scene.add(new AmbientLight(0xaab8cf, 5));
    const sunlight = new DirectionalLight(0xdce8ff, 2.6);
    sunlight.position.set(-4, 3.5, 5);
    this.scene.add(sunlight);
    const rimLight = new DirectionalLight(0x2563eb, 1);
    rimLight.position.set(4, -2, -4);
    this.scene.add(rimLight);

    this.observeContainer();
    this.resize();
    this.setScenery(this.sceneryCommand);
    this.initializationProgress.ready();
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
    if (this.controls) {
      this.controls.minDistance = this.minimumCameraDistance;
      this.renderer.domElement.dataset.framing =
        this.camera.aspect > 1.05 ? "horizontal" : "full";
      this.renderer.domElement.dataset.minimumCameraDistance =
        this.controls.minDistance.toFixed(3);
      if (this.camera.position.length() < this.controls.minDistance) {
        this.camera.position.setLength(this.controls.minDistance);
        this.controls.update();
        this.publishView();
      }
    }
    this.renderer.setSize(width, height, false);
    this.requestRender();
  }

  setAutoRotate(enabled: boolean) {
    if (!this.controls) return;
    if (enabled) this.releaseFlightCamera();
    this.controls.autoRotate = enabled && !this.options.reducedMotion;
    this.options.onAutoRotateChange?.(this.controls.autoRotate);
    this.requestRender();
  }

  zoomBy(factor: number) {
    this.releaseFlightCamera();
    this.cancelRouteAnimation();
    if (!this.controls) return;
    const distance = this.camera.position.length();
    const nextDistance = Math.min(
      MAX_CAMERA_DISTANCE,
      Math.max(this.controls.minDistance, distance * factor),
    );
    this.camera.position.setLength(nextDistance);
    this.controls.update();
    this.publishView();
  }

  resetView() {
    this.releaseFlightCamera();
    this.cancelRouteAnimation();
    if (!this.controls) return;
    this.camera.position.set(0, 0.15, INITIAL_CAMERA_DISTANCE);
    this.controls.target.set(0, 0, 0);
    this.controls.update();
    this.publishView();
  }

  setSelectedCountry(countryId: string | null) {
    this.countryInteraction?.setSelectedCountry(countryId);
  }

  setComparedCountries(countryIds: readonly string[]) {
    this.countryInteraction?.setComparedCountries(countryIds);
  }

  setCountryInteractionEnabled(enabled: boolean) {
    this.countryInteraction?.setEnabled(enabled && !this.contextLost);
  }

  setRoute(command: GlobeRouteCommand | null) {
    if (!this.earthGroup || !this.controls || this.disposed) return;
    if (command && !validRouteCommand(command)) command = null;
    if (this.flightLayer && this.flightLayer.command.id !== command?.flightId)
      this.endFlight("cancelled");
    if (!this.routeLayer) {
      this.routeLayer = new GlobeRouteLayer(this.capabilities?.tier);
      this.earthGroup.add(this.routeLayer.group);
    }
    this.routeLayer.setRoute(command);
    this.routeLayer.setFlight(
      this.flightLayer?.command.from ?? null,
      this.flightLayer?.command.to,
    );
    this.publishRouteMetrics();
    const stop = command?.stops.find(
      (stop) => stop.id === command.currentStopId,
    );
    const focusKey =
      stop && command ? JSON.stringify([command.scope, stop.id]) : null;
    if (!focusKey || command?.focusOnChange === false)
      this.cancelRouteAnimation();
    else if (focusKey !== this.routeFocusKey && stop) {
      const fresh =
        command?.focusAt !== undefined &&
        performance.now() - command.focusAt >= 0 &&
        performance.now() - command.focusAt < 900;
      this.focusSurface(
        stop.latitude,
        stop.longitude,
        fresh && !this.contextLost && !this.documentHidden,
      );
    }
    this.routeFocusKey = focusKey;
    this.requestRender();
  }

  private publishRouteMetrics() {
    if (!this.renderer) return;
    this.renderer.domElement.dataset.routeStopCount = String(
      this.routeLayer?.stopCount ?? 0,
    );
    this.renderer.domElement.dataset.routeLegCount = String(
      this.routeLayer?.legCount ?? 0,
    );
  }

  private focusSurface(latitude: number, longitude: number, animate = true) {
    if (!this.controls || !this.earthGroup) return;
    this.cancelRouteAnimation();
    this.controls.autoRotate = false;
    this.options.onAutoRotateChange?.(false);
    const damping = this.controls.enableDamping;
    this.controls.enableDamping = false;
    this.controls.update();
    this.controls.enableDamping = damping;
    this.earthGroup.updateMatrixWorld(true);
    const target = this.earthGroup
      .localToWorld(routePosition(latitude, longitude))
      .normalize()
      .multiplyScalar(Math.max(this.controls.minDistance, 6.5));
    if (this.options.reducedMotion || !animate)
      this.camera.position.copy(target);
    else
      this.routeTween = {
        points: routeArc(this.camera.position, target, 100),
        to: target,
        startedAt: performance.now(),
      };
    this.controls.target.set(0, 0, 0);
    this.requestRender();
    this.publishView();
  }

  setLandmarks(command: GlobeLandmarkCommand | null) {
    this.sceneryLandmarks = command?.landmarks ?? [];
    this.environmentLayer?.setLandmarkClearSpace(this.sceneryLandmarks);
    if (!this.earthGroup || !this.capabilities || this.disposed) return;
    if (!this.landmarkLayer && command?.landmarks.length) {
      this.landmarkLayer = new GlobeLandmarkLayer(
        this.capabilities.tier,
        this.options.reducedMotion,
      );
      this.earthGroup.add(this.landmarkLayer.group);
    }
    this.landmarkLayer?.setLandmarks(
      command,
      performance.now(),
      this.documentHidden || this.contextLost,
    );
    if (this.renderer)
      this.renderer.domElement.dataset.landmarkCount = String(
        this.landmarkLayer?.group.children.length ?? 0,
      );
    this.requestRender();
  }

  setLandmarkScene({ run, discovery }: LandmarkSceneCommand) {
    const previous = this.discoveryCommand;
    this.discoveryCommand = run ? null : discovery;
    const current = this.discoveryCommand;
    this.setLandmarks(run ?? current);
    this.landmarkLayer?.setSelected(current?.selectedId ?? null);
    if (
      current?.selectedId &&
      (previous?.scope !== current.scope ||
        previous.focusVersion !== current.focusVersion)
    ) {
      const place = current.landmarks.find(
        (item) => item.id === current.selectedId,
      );
      if (place) this.focusSurface(place.latitude, place.longitude);
    }
  }

  private readonly pickDiscovery = (x: number, y: number, coarse: boolean) => {
    const command = this.discoveryCommand;
    if (!command || this.contextLost || !this.renderer) return false;
    const id = this.landmarkLayer?.hitTest(
      this.camera,
      this.renderer.domElement.getBoundingClientRect(),
      x,
      y,
      coarse ? 18 : 6,
    );
    if (!id) return false;
    this.options.onDiscoverySelect?.(command.scope, id);
    return true;
  };

  private flightResources(): FlightResources {
    return {
      geometries: this.renderer?.info.memory.geometries ?? 0,
      textures: this.renderer?.info.memory.textures ?? 0,
      drawCalls: this.renderer?.info.render.calls ?? 0,
    };
  }

  startFlight(command: GlobeFlightCommand) {
    if (this.flightLayer?.command.id === command.id) return;
    this.endFlight("cancelled");
    if (!this.earthGroup || !this.controls || !this.renderer || this.disposed)
      return;
    this.cancelRouteAnimation();
    if (
      !Number.isFinite(command.durationMs) ||
      command.durationMs <= 0 ||
      [command.from, command.to].some(
        (stop) =>
          !Number.isFinite(stop.latitude) ||
          Math.abs(stop.latitude) > 90 ||
          !Number.isFinite(stop.longitude) ||
          Math.abs(stop.longitude) > 180,
      )
    )
      return;
    this.flightLayer = new GlobeFlightLayer(command, this.flightResources());
    this.flightWasHidden = this.documentHidden;
    this.routeLayer?.setFlight(command.from, command.to);
    this.publishRouteMetrics();
    this.earthGroup.add(this.flightLayer.group);
    this.flightPublishedAt = -Infinity;
    this.controls.autoRotate = false;
    this.options.onAutoRotateChange?.(false);
    const damping = this.controls.enableDamping;
    this.controls.enableDamping = false;
    this.controls.update();
    this.controls.enableDamping = damping;
    this.renderer.domElement.dataset.flightState = "departing";
    delete this.renderer.domElement.dataset.flightReport;
    if (
      this.options.reducedMotion ||
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
    ) {
      this.endFlight("reduced-motion");
      return;
    }
    this.requestRender();
  }

  endFlight(reason: FlightEndReason) {
    const flight = this.flightLayer;
    if (!flight) return;
    this.flightLayer = null;
    this.routeLayer?.setFlight(null);
    this.publishRouteMetrics();
    if (
      reason !== "cancelled" &&
      flight.following &&
      this.earthGroup &&
      this.controls
    ) {
      // Clear residual drag momentum before settling at the destination.
      const damping = this.controls.enableDamping;
      this.controls.enableDamping = false;
      this.controls.update();
      this.earthGroup.updateMatrixWorld(true);
      this.camera.position.copy(
        this.earthGroup
          .localToWorld(
            routePosition(
              flight.command.to.latitude,
              flight.command.to.longitude,
            ),
          )
          .normalize()
          .multiplyScalar(Math.max(this.controls.minDistance, 6.5)),
      );
      this.controls.update();
      this.controls.enableDamping = damping;
      this.publishView();
    }
    flight.dispose();
    const report = flight.report(reason, this.flightResources());
    if (this.renderer) {
      this.renderer.domElement.dataset.flightState = "idle";
      this.renderer.domElement.dataset.flightReport = JSON.stringify(report);
    }
    this.options.onFlightEnd?.(report);
    this.requestRender();
  }

  private readonly releaseFlightCamera = () => {
    if (this.flightLayer) this.flightLayer.following = false;
  };

  skipRouteAnimation() {
    this.endFlight("skipped");
    if (this.routeTween) this.camera.position.copy(this.routeTween.to);
    this.cancelRouteAnimation();
    this.controls?.update();
    this.publishView();
    this.requestRender();
  }
  private readonly cancelRouteAnimation = () => {
    this.routeTween = null;
  };

  focusCountry(countryId: string, options?: { zoom: "maximum" }) {
    this.cancelRouteAnimation();
    const country = getCountryById(countryId);
    if (!country || !this.earthGroup || !this.controls) return;
    this.controls.autoRotate = false;
    this.options.onAutoRotateChange?.(false);
    // Flush an unfinished drag before placing the camera at the requested country.
    const damping = this.controls.enableDamping;
    this.controls.enableDamping = false;
    this.controls.update();
    this.earthGroup.updateMatrixWorld(true);
    const distance =
      options?.zoom === "maximum"
        ? this.controls.minDistance
        : Math.max(this.controls.minDistance, this.camera.position.length());
    this.camera.position.copy(
      this.earthGroup
        .localToWorld(countryPosition(country.latitude, country.longitude))
        .normalize()
        .multiplyScalar(distance),
    );
    this.controls.target.set(0, 0, 0);
    this.controls.update();
    this.controls.enableDamping = damping;
    this.publishView();
    this.requestRender();
  }

  setGeographyLayers(layers: readonly GeographyLayerData[]) {
    if (this.disposed || !this.earthGroup || !this.capabilities) return;
    if (!this.teachingLayer && layers.length) {
      this.teachingLayer = new GlobeGeographyLayer(
        this.capabilities.tier,
        this.container,
      );
      this.earthGroup.add(this.teachingLayer.group);
    }
    this.teachingLayer?.setLayers(layers);
    if (this.renderer)
      this.renderer.domElement.dataset.geographyLayers =
        this.teachingLayer?.enabledIds.join(",") ?? "";
    this.requestRender();
  }

  setScenery(command: SceneryCommand) {
    this.sceneryCommand = {
      preference: command.preference === "off" ? "off" : "auto",
      visible: command.visible === true,
    };
    if (this.disposed || !this.earthGroup || !this.capabilities) return;
    try {
      if (
        this.sceneryCommand.preference === "off" ||
        !this.sceneryCommand.visible ||
        this.capabilities.tier === "low"
      ) {
        this.environmentLayer?.dispose();
        this.environmentLayer = null;
      } else if (!this.environmentLayer) {
        this.environmentLayer = new GlobeEnvironmentLayer(
          this.capabilities.tier,
        );
        this.environmentLayer.setLandmarkClearSpace(this.sceneryLandmarks);
        this.environmentLayer.initialize();
        this.earthGroup.add(this.environmentLayer.group);
      }
      this.options.onSceneryStatus?.("ready", this.capabilities.tier);
    } catch {
      this.environmentLayer?.dispose();
      this.environmentLayer = null;
      this.options.onSceneryStatus?.("unavailable", this.capabilities.tier);
    }
    this.updateSceneryZoom();
    this.publishSceneryMetrics();
    this.requestRender();
  }
  private updateSceneryZoom() {
    if (!this.environmentLayer) return;
    this.environmentLayer.updateZoom(
      this.camera.position.length() /
        Math.max(4.5, (this.controls?.minDistance ?? 4.5) * 1.01),
    );
  }
  private publishSceneryMetrics() {
    if (!this.renderer) return;
    const data = this.renderer.domElement.dataset;
    data.sceneryAtmosphere = String(
      this.environmentLayer?.atmosphereCount ?? 0,
    );
    data.sceneryClouds = String(this.environmentLayer?.cloudCount ?? 0);
    data.sceneryTerrain = String(
      this.environmentLayer?.visibleTerrainCount ?? 0,
    );
    data.sceneryLayers = this.environmentLayer ? "1" : "0";
  }

  async retryGeography() {
    if (
      this.disposed ||
      !this.renderer ||
      !this.earthGroup ||
      !this.capabilities ||
      this.geographyAbortController ||
      this.renderer.domElement.dataset.boundarySource !== "unavailable"
    ) {
      return;
    }

    const boundaryData = await this.loadBoundaryData();
    if (this.disposed || !boundaryData) {
      if (!this.disposed) this.options.onGeographyState?.("unavailable");
      return;
    }

    this.attachCountryBoundaries(boundaryData);
    this.options.onGeographyState?.("ready");
    this.requestRender();
  }

  dispose() {
    if (this.disposed) return;
    this.endFlight("cancelled");
    this.disposed = true;
    this.routeTween = null;
    this.routeLayer?.dispose();
    this.routeLayer = null;
    this.routeFocusKey = null;
    this.landmarkLayer?.dispose();
    this.landmarkLayer = null;
    this.teachingLayer?.dispose();
    this.teachingLayer = null;
    this.environmentLayer?.dispose();
    this.environmentLayer = null;
    this.sceneryLandmarks = [];
    this.discoveryCommand = null;
    this.scene.clear();
    this.resources.dispose();
    this.renderer = null;
    this.controls = null;
    this.scheduler = null;
    this.earthGroup = null;
    this.capabilities = null;
    this.countryInteraction = null;
    this.geographyAbortController = null;
  }

  private readonly renderFrame = (time: number) => {
    if (this.disposed || !this.renderer || !this.controls) return false;
    const frameStartedAt = performance.now();
    if (this.landmarkLayer?.revealing) this.needsRender = true;
    const revealing = this.landmarkLayer?.update(time) ?? false;
    const flight = this.flightLayer;
    let flightProgress = 0;
    if (flight) {
      flightProgress = flight.update(time);
      if (flight.following && this.earthGroup) {
        this.earthGroup.updateMatrixWorld(true);
        this.camera.position.copy(
          this.earthGroup
            .localToWorld(
              this.flightCameraPosition.copy(flight.cameraDirection),
            )
            .normalize()
            .multiplyScalar(Math.max(this.controls.minDistance, 6.5)),
        );
      }
      this.needsRender = true;
      if (time - this.flightPublishedAt >= 250) {
        this.flightPublishedAt = time;
        if (flight.following) this.publishView();
        const phase =
          flightProgress < 0.15
            ? "departing"
            : flightProgress > 0.85
              ? "arriving"
              : "flying";
        this.renderer.domElement.dataset.flightState = phase;
        this.options.onFlightUpdate?.({
          id: flight.command.id,
          progress: flightProgress,
          following: flight.following,
          phase,
        });
      }
    }
    if (this.routeTween) {
      const tween = this.routeTween;
      const progress = Math.min(1, Math.max(0, (time - tween.startedAt) / 700));
      const eased = progress * progress * (3 - 2 * progress);
      this.camera.position
        .copy(tween.points[Math.min(100, Math.round(eased * 100))])
        .normalize()
        .multiplyScalar(tween.to.length());
      if (progress === 1) {
        this.routeTween = null;
        this.publishView();
      }
      this.needsRender = true;
    }
    const cameraChanged = this.controls.update();
    if (this.needsRender || cameraChanged || this.controls.autoRotate) {
      this.updateSceneryZoom();
      this.publishSceneryMetrics();
      this.countryInteraction?.updateMarkerScale();
      this.teachingLayer?.updateLabels(
        this.camera,
        this.container.clientWidth,
        this.container.clientHeight,
      );
      this.renderer.render(this.scene, this.camera);
      this.renderCount += 1;
      this.renderer.domElement.dataset.renderCount = String(this.renderCount);
      this.renderer.domElement.dataset.geometryCount = String(
        this.renderer.info.memory.geometries,
      );
      this.renderer.domElement.dataset.textureCount = String(
        this.renderer.info.memory.textures,
      );
      this.needsRender = false;
      this.lastFrameTimeMs = performance.now() - frameStartedAt;
      this.renderer.domElement.dataset.frameTimeMs =
        this.lastFrameTimeMs.toFixed(3);
      this.renderer.domElement.dataset.drawCalls = String(
        this.renderer.info.render.calls,
      );
      this.renderer.domElement.dataset.renderTriangles = String(
        this.renderer.info.render.triangles,
      );
      this.sampleFrames += 1;
      if (this.recoveringContext) {
        this.recoveringContext = false;
        this.options.onLifecycleChange?.("ready");
      }
    }
    if (flight) {
      flight.recordFrame(
        performance.now() - frameStartedAt,
        this.flightResources(),
      );
      if (flightProgress >= 1) this.endFlight("arrived");
    }
    const continueRendering =
      cameraChanged ||
      this.controls.autoRotate ||
      this.routeTween !== null ||
      revealing ||
      this.flightLayer !== null;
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

  private async loadBoundaryData() {
    if (this.geographyAbortController) return null;
    const controller = new AbortController();
    this.geographyAbortController = controller;
    this.resources.addCleanup(() => controller.abort());
    this.options.onGeographyState?.("loading");

    try {
      return await loadGlobeBoundaries({
        url: "/data/world-50m.topo.json",
        radius: EARTH_RADIUS * 1.0025,
        signal: controller.signal,
        onProgress: (progress) =>
          this.initializationProgress?.boundaryProgress(progress),
      });
    } catch {
      return null;
    } finally {
      this.initializationProgress?.boundariesSettled();
      if (this.geographyAbortController === controller) {
        this.geographyAbortController = null;
      }
    }
  }

  private attachCountryBoundaries(boundaryData: GlobeBoundaryData) {
    if (!this.earthGroup || !this.renderer || !this.capabilities) return;
    this.earthGroup.add(
      createCountryBoundaries(this.resources, boundaryData, this.capabilities),
    );
    this.countryInteraction?.setGeometry(boundaryData.countries);
    this.renderer.domElement.dataset.boundarySource = boundaryData.source;
    this.renderer.domElement.dataset.countryCount = String(
      boundaryData.countryCount,
    );
    this.renderer.domElement.dataset.boundarySegments = String(
      boundaryData.segmentCount,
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
    if (this.routeTween) this.camera.position.copy(this.routeTween.to);
    this.cancelRouteAnimation();
    this.landmarkLayer?.finishReveal();
    this.endFlight("context-lost");
    this.countryInteraction?.setEnabled(false);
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
    if (this.documentHidden && this.flightLayer) this.flightWasHidden = true;
    if (!this.documentHidden && this.flightWasHidden) {
      this.flightWasHidden = false;
      this.endFlight("interrupted");
    }
    if (this.documentHidden && this.routeTween) {
      this.camera.position.copy(this.routeTween.to);
      this.cancelRouteAnimation();
    }
    if (this.documentHidden) this.landmarkLayer?.finishReveal();
    this.updateSchedulerSuspension();
    if (!this.documentHidden) this.requestRender();
  };

  private updateSchedulerSuspension() {
    const suspended = this.documentHidden || this.contextLost;
    this.scheduler?.setSuspended(suspended);
    this.flightLayer?.clock.pause();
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

    const measuredFramesPerSecond =
      elapsed > 0 ? Math.round((this.sampleFrames * 1_000) / elapsed) : 0;
    if (mode === "active") {
      this.lastActiveFramesPerSecond = measuredFramesPerSecond;
    }

    this.options.onPerformanceSample({
      mode,
      framesPerSecond: mode === "idle" ? 0 : measuredFramesPerSecond,
      lastActiveFramesPerSecond: this.lastActiveFramesPerSecond,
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
      lastActiveFramesPerSecond: this.lastActiveFramesPerSecond,
      frameTimeMs: this.lastFrameTimeMs,
      drawCalls: this.renderer.info.render.calls,
      triangles: this.renderer.info.render.triangles,
      qualityTier: this.qualityTier,
    });
  }

  private readonly publishView = () => {
    if (!this.options.onViewChange) return;
    const snapshot: GlobeViewSnapshot = globeView(
      this.camera.position,
      this.earthGroup,
    );
    this.options.onViewChange(snapshot);
  };
}

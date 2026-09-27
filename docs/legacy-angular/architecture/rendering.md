# 3D Rendering Architecture

Three.js integration with Angular, GPU-optimized rendering techniques, and WebGL performance strategies.

---

## Table of Contents

1. [Three.js + Angular Integration](#threejs--angular-integration)
2. [Globe Rendering Pipeline](#globe-rendering-pipeline)
3. [GPU-Optimized Selection](#gpu-optimized-selection)
4. [Performance Optimizations](#performance-optimizations)
5. [Memory Management](#memory-management)

---

## Three.js + Angular Integration

### Challenge

Three.js is **imperative** (direct scene manipulation), Angular is **declarative** (template-driven). Bridging these paradigms requires careful architecture.

### Solution: Service Wrapper Pattern

```typescript
@Injectable({ providedIn: "root" })
export class GlobeSceneService {
  // Three.js imperative layer
  private scene: THREE.Scene;
  private renderer: THREE.WebGLRenderer;
  private camera: THREE.PerspectiveCamera;

  // Angular reactive layer
  readonly isReady = signal(false);
  readonly selectedCountry = signal<string | null>(null);

  // Sync Angular → Three.js with effects
  constructor() {
    effect(() => {
      const country = this.selectedCountry();
      if (country) {
        this.highlightCountry(country);
      }
    });
  }

  // Three.js methods (imperative)
  private highlightCountry(code: string): void {
    // Direct scene manipulation
    const mesh = this.countryMeshes.get(code);
    if (mesh) {
      mesh.material.emissive.setHex(0x444444);
    }
  }
}
```

### Benefits

- **Separation of concerns** - Three.js logic isolated in services
- **Reactive updates** - Signals trigger scene updates automatically
- **Testability** - Services can be mocked without WebGL
- **Memory safety** - Cleanup handled in `ngOnDestroy`

---

## Globe Rendering Pipeline

### Initialization Flow

```
1. Create WebGL Renderer → 2. Build Scene Graph → 3. Load Textures → 4. Create Country Meshes → 5. Start Animation Loop
```

### Scene Graph Structure

```
Scene
├── AmbientLight
├── DirectionalLight
├── Globe Group
│   ├── Earth Sphere (base mesh)
│   ├── Country Meshes (241 geometries)
│   └── Atmosphere Shader
├── Migration Lines Group (bird paths)
└── UI Helpers (raycaster, selection highlight)
```

### Render Loop

```typescript
class GlobeSceneService {
  private animationId: number | null = null;

  private animate = (): void => {
    this.animationId = requestAnimationFrame(this.animate);

    // Update controls
    this.controls.update();

    // Update animations
    if (this.migrationAnimator) {
      this.migrationAnimator.update();
    }

    // Render
    this.renderer.render(this.scene, this.camera);
  };

  dispose(): void {
    if (this.animationId) {
      cancelAnimationFrame(this.animationId);
    }
  }
}
```

---

## GPU-Optimized Selection

### Challenge

Raycasting against 241 country meshes every frame is expensive.

### Solution: ID Texture Picking

Instead of CPU raycasting, use GPU color-based selection:

```typescript
class CountrySelectionService {
  private pickingTexture: THREE.WebGLRenderTarget;
  private pickingScene: THREE.Scene;

  // Each country gets a unique color (R, G, B = country ID)
  private countryColorMap = new Map<number, string>();

  selectCountryAtPoint(x: number, y: number): string | null {
    // Render picking scene to texture
    this.renderer.setRenderTarget(this.pickingTexture);
    this.renderer.render(this.pickingScene, this.camera);

    // Read pixel color at mouse position
    const pixelBuffer = new Uint8Array(4);
    this.renderer.readRenderTargetPixels(this.pickingTexture, x, y, 1, 1, pixelBuffer);

    // Convert RGB to country ID
    const id = (pixelBuffer[0] << 16) | (pixelBuffer[1] << 8) | pixelBuffer[2];
    return this.countryColorMap.get(id) ?? null;
  }
}
```

### Benefits

- **O(1) selection** - Constant time regardless of mesh count
- **GPU-accelerated** - Leverages graphics hardware
- **Pixel-perfect** - Accurate selection at any zoom level

---

## Performance Optimizations

### 1. Instanced Geometry (Implemented)

**File:** `src/app/features/bird-migration/rendering/path-particles.renderer.ts`

For repeated elements (migration particles), we use InstancedMesh to reduce draw calls from N to 1:

```typescript
private instancedMesh: THREE.InstancedMesh | null = null;
private readonly MAX_PARTICLES = 200;
private readonly tempMatrix = new THREE.Matrix4();
private readonly tempPosition = new THREE.Vector3();

private createInstancedMesh(): void {
  const geometry = new THREE.SphereGeometry(0.015, 8, 6);
  const material = new THREE.MeshBasicMaterial({
    color: this.particleColor,
    transparent: true,
    opacity: 0.9,
  });
  this.instancedMesh = new THREE.InstancedMesh(geometry, material, this.MAX_PARTICLES);
  this.instancedMesh.count = 0; // Start with no visible instances
}

updateParticles(particles: Particle[]): void {
  particles.forEach((particle, i) => {
    this.tempPosition.set(particle.x, particle.y, particle.z);
    this.tempMatrix.setPosition(this.tempPosition);
    this.instancedMesh!.setMatrixAt(i, this.tempMatrix);
  });
  this.instancedMesh!.count = particles.length;
  this.instancedMesh!.instanceMatrix.needsUpdate = true;
}
```

**Result:** 90%+ reduction in draw calls for particle systems

### 2. Level of Detail (LOD) - Implemented

**File:** `src/lib/services/country-lod.service.ts`

Custom LOD system for country meshes with 4 detail levels:

```typescript
const DEFAULT_LOD_LEVELS: LODLevel[] = [
  { distance: 0, detail: 1.0, label: 'full' },     // Close: 100% vertices
  { distance: 5, detail: 0.5, label: 'medium' },   // Medium: 50% vertices
  { distance: 8, detail: 0.25, label: 'low' },     // Far: 25% vertices
  { distance: 12, detail: 0.1, label: 'minimal' }, // Very far: 10% vertices
];

// Update LOD levels based on camera position (throttled to 100ms)
update(camera: Camera): void {
  if (!this.isEnabled()) return;

  const now = performance.now();
  if (now - this.lastUpdateTime < this.updateInterval) return;

  this.countryData.forEach((data, name) => {
    const distance = this.calculateDistance(data.mesh, camera.position);
    const targetLOD = this.getLODLevel(distance);
    if (targetLOD !== data.currentLOD) {
      this.switchLOD(name, data, targetLOD);
    }
  });
}
```

**Result:** Up to 90% vertex reduction for distant countries

### 3. Frustum Culling

Only render visible objects (enabled by default):

```typescript
mesh.frustumCulled = true; // Default, but explicit
```

### 4. Texture Optimization (Implemented)

**File:** `src/lib/services/texture-loader.service.ts`

KTX2 compressed textures with automatic fallback:

```typescript
async loadTexture(basePath: string, options: TextureLoadOptions = {}): Promise<TextureLoadResult> {
  const { format = 'auto', colorSpace = 'srgb', generateMipmaps = true } = options;

  // Check cache first
  const cached = this.textureCache.get(cacheKey);
  if (cached) return { texture: cached, format, compressed: true, loadTime: 0 };

  // Try KTX2 first if available
  if ((format === 'auto' || format === 'ktx2') && this.ktx2Initialized) {
    try {
      texture = await this.loadKTX2Texture(`${basePath}.ktx2`);
      compressed = true;
    } catch {
      // Fall back to standard formats (jpg, png)
      texture = await this.loadStandardTexture(basePath);
    }
  }

  // Apply options
  texture.colorSpace = colorSpace === 'srgb' ? SRGBColorSpace : LinearSRGBColorSpace;
  texture.generateMipmaps = generateMipmaps;

  return { texture, format, compressed, loadTime };
}
```

**Result:** 30-50% memory reduction for textures

### 5. Adaptive Geometry (Implemented)

**File:** `src/app/pages/globe/services/globe-scene.service.ts`

Device-aware sphere complexity:

```typescript
private getOptimalSphereSegments(): number {
  const memory = (navigator as any).deviceMemory ?? 4;
  const cores = navigator.hardwareConcurrency ?? 4;
  const isMobile = /Mobile|Android|iOS|iPhone|iPad/.test(navigator.userAgent);

  if (isMobile && (memory < 4 || cores < 4)) return 48;  // Low-end mobile
  if (isMobile || memory < 4) return 64;                  // Mobile or low memory
  if (memory < 8 || cores < 8) return 96;                 // Mid-range
  return 128;                                              // High-end desktop
}
```

**Result:** 25-50% vertex reduction on low-end devices

### 6. Web Worker Triangulation (Implemented)

**Files:**

- `src/lib/services/triangulation-worker.service.ts`
- `src/lib/workers/triangulation.worker.ts`

Off-main-thread polygon triangulation with zero-copy buffer transfer:

```typescript
// Worker sends results with transferable buffers
self.postMessage(response, {
  transfer: [vertices.buffer, indices.buffer],
});

// Service reconstructs BufferGeometry
const geometry = new BufferGeometry();
geometry.setAttribute("position", new Float32BufferAttribute(message.vertices, 3));
geometry.setIndex(Array.from(message.indices));
geometry.computeVertexNormals();
```

**Result:** Non-blocking geometry creation, smoother UI during country mesh generation

---

## Memory Management

### Challenge

WebGL resources (textures, geometries, materials) aren't garbage collected automatically.

### Solution: Explicit Disposal

```typescript
@Injectable({ providedIn: "root" })
export class MemoryManagementService {
  private disposables: Set<THREE.Object3D> = new Set();

  register(object: THREE.Object3D): void {
    this.disposables.add(object);
  }

  disposeAll(): void {
    this.disposables.forEach((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => m.dispose());
        } else {
          obj.material.dispose();
        }
      }
    });
    this.disposables.clear();
  }
}
```

### Cleanup in Components

```typescript
@Component({...})
export class GlobeComponent implements OnDestroy {
  private readonly sceneService = inject(GlobeSceneService);

  ngOnDestroy(): void {
    this.sceneService.dispose();
  }
}
```

---

## Performance Metrics

| Metric           | Target   | Actual              |
| ---------------- | -------- | ------------------- |
| **Frame rate**   | 60 FPS   | 60 FPS (consistent) |
| **Initial load** | < 3s     | ~2s                 |
| **Memory usage** | < 200 MB | ~150 MB             |
| **GPU memory**   | < 100 MB | ~80 MB              |

---

**Related:** [Overview](./overview.md) | [Performance](./performance.md) | [Components](./components.md)

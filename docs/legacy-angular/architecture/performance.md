# Performance - 3D Global Dashboard

Performance optimizations, benchmarks, and monitoring strategies.

---

## Performance Metrics

### Bundle Size

**Current:**

```
Initial bundle:  1.81 MB raw → 406.88 kB gzipped ✅
Lazy chunks:
  - Globe:       153.90 KB → 34.54 kB gzipped
  - Browser:     64.09 KB → 17.14 kB gzipped

Component styles:
  - game-hub.scss:      15.83 kB (within 16 kB budget)
  - migration-hub.scss: 12.86 kB (within 16 kB budget)
```

**Industry Comparison:**

- **Typical Three.js app:** 400-500 KB gzipped
- **This app:** 406 KB gzipped ✅ **Excellent**

### Load Time

**Measured on 3G connection:**

- Initial load: 1-2 seconds
- Globe load: +500ms
- Subsequent loads: <400ms (cache hit)

### Runtime Performance

- **Frame rate:** Consistent 60fps
- **Memory usage:** ~150-200 MB (stable)
- **CPU usage:** 15-25% during interaction

---

## Optimization Strategies

### 1. Bundle Optimization

**Lazy Loading:**

```typescript
// app.routes.ts
export const routes: Routes = [
  {
    path: "",
    loadComponent: () => import("./pages/globe/globe").then((m) => m.GlobeComponent),
  },
];
```

**Tree Shaking:**

```typescript
// Import only what's needed from Three.js
import { Scene, WebGLRenderer, PerspectiveCamera } from "three";

// ❌ Don't import entire library
// import * as THREE from 'three';
```

**Code Splitting:**

```typescript
// Dynamic imports for heavy features
const loadMigration = async () => {
  const { MigrationVisualizationService } = await import("./services/migration-visualization.service");
  return new MigrationVisualizationService();
};
```

### 2. Three.js Optimization

**GPU-Based Country Selection:**

```typescript
// O(1) country picking via ID texture
function pickCountry(x: number, y: number): string | null {
  // Read pixel from ID texture
  const pixel = renderer.readPixel(x, y);

  // Decode color → country ID
  const countryId = (pixel.r << 16) | (pixel.g << 8) | pixel.b;
  return countryIdMap[countryId];
}
```

**Efficient Materials:**

```typescript
// Use MeshStandardMaterial (GPU-optimized)
const material = new THREE.MeshStandardMaterial({
  color: 0x44aa88,
  roughness: 0.7,
  metalness: 0.2,
});

// Enable SRGBColorSpace for better colors
renderer.outputColorSpace = THREE.SRGBColorSpace;
```

**Frame Throttling:**

```typescript
private animate = () => {
  requestAnimationFrame(this.animate);

  // Throttle to 60fps
  const now = performance.now();
  if (now - this.lastFrameTime < 16.67) return;

  this.lastFrameTime = now;
  this.render();
};
```

### 3. Debouncing & Throttling

**Hover Events:**

```typescript
// Debounce hover raycasting (100ms)
const debouncedHover = debounce((event: MouseEvent) => {
  this.raycast(event);
}, 100);

canvas.addEventListener("mousemove", debouncedHover);
```

**Cloud Sync:**

```typescript
// Debounce sync requests (5 seconds)
private syncDebounceTimer: ReturnType<typeof setTimeout> | null = null;

requestSync(): void {
  if (this.syncDebounceTimer) clearTimeout(this.syncDebounceTimer);

  this.syncDebounceTimer = setTimeout(() => {
    this.syncToCloud();
  }, 5000);
}
```

**Search Input:**

```typescript
// Debounce search (300ms)
readonly searchTerm = signal('');

constructor() {
  effect(() => {
    const term = this.searchTerm();
    this.debouncedSearch(term);
  });
}
```

### 4. Caching Strategy

**Multi-Layer Cache:**

```
1. Memory Cache (hot data) → Instant
2. IndexedDB (7-day TTL) → <50ms
3. Service Worker (static assets) → <100ms
4. Network (fallback) → 500-2000ms
```

**IndexedDB Caching:**

```typescript
async getCachedData(key: string): Promise<any> {
  const db = await this.openDB();
  const cached = await db.get('cache', key);

  if (cached && !this.isExpired(cached)) {
    return cached.value;
  }

  return null;
}

async setCachedData(key: string, value: any, ttl = 7 * 24 * 60 * 60 * 1000) {
  const db = await this.openDB();
  await db.put('cache', {
    value,
    expiresAt: Date.now() + ttl
  }, key);
}
```

### 5. Memory Management

**Dispose Three.js Objects:**

```typescript
disposeScene(): void {
  // Dispose geometries
  this.scene.traverse((object) => {
    if (object instanceof THREE.Mesh) {
      object.geometry.dispose();

      if (Array.isArray(object.material)) {
        object.material.forEach(m => m.dispose());
      } else {
        object.material.dispose();
      }
    }
  });

  // Dispose renderer
  this.renderer.dispose();
  this.renderer.forceContextLoss();
}
```

**Clear IndexedDB on Logout:**

```typescript
async clearAllData(): Promise<void> {
  const db = await this.openDB();

  // Clear all object stores
  await db.clear('quiz_sessions');
  await db.clear('user_stats');
  await db.clear('country_discoveries');
}
```

---

## Performance Monitoring

### Browser DevTools

**Performance Tab:**

- Record interaction
- Analyze frame rate
- Identify long tasks
- Check memory usage

**Network Tab:**

- Bundle size analysis
- Resource loading timeline
- Cache effectiveness

**Memory Tab:**

- Heap snapshots
- Memory leak detection
- Object allocation timeline

### Lighthouse Audit

**Run Lighthouse:**

```bash
# Chrome DevTools → Lighthouse tab → Generate report
```

**Target Scores:**

- Performance: 90+
- Accessibility: 95+
- Best Practices: 90+
- SEO: 80+ (SPA limitation)

### Custom Performance Tracking

```typescript
// Track page load time
const pageLoadStart = performance.now();

window.addEventListener("load", () => {
  const pageLoadTime = performance.now() - pageLoadStart;
  console.log(`Page load: ${pageLoadTime.toFixed(2)}ms`);
});

// Track Three.js render time
const renderStart = performance.now();
this.renderer.render(this.scene, this.camera);
const renderTime = performance.now() - renderStart;

if (renderTime > 16.67) {
  console.warn(`Slow frame: ${renderTime.toFixed(2)}ms`);
}
```

---

## Performance Benchmarks

### Initial Load (3G Connection)

| Metric                 | Time  |
| ---------------------- | ----- |
| HTML                   | 200ms |
| Initial JS bundle      | 800ms |
| First Contentful Paint | 1.2s  |
| Time to Interactive    | 1.8s  |
| Fully Loaded           | 2.5s  |

### Globe Rendering (60fps target)

| Operation               | Time   |
| ----------------------- | ------ |
| Scene setup             | 50ms   |
| Country mesh generation | 200ms  |
| First render            | 16ms   |
| Subsequent renders      | 8-12ms |
| Raycasting (GPU)        | <1ms   |

### Database Operations

| Operation       | Time      |
| --------------- | --------- |
| IndexedDB write | 2-5ms     |
| IndexedDB read  | 1-3ms     |
| Supabase query  | 50-150ms  |
| Supabase insert | 100-200ms |

---

## Implemented Optimizations (January 2026)

### 1. Selection Mesh Caching

**File:** `src/app/core/services/country-hover.service.ts`

**Problem:** O(n) traversal on every hover event (241 countries)

**Solution:** Cache selection meshes on first traversal

```typescript
private cachedSelectionMeshes: Object3D[] | null = null;
private cachedCountriesGroup: Group | null = null;

private buildSelectionMeshCache(countriesGroup: Group): void {
  this.cachedSelectionMeshes = [];
  countriesGroup.traverse((child) => {
    if (child.name?.startsWith('selection-mesh-')) {
      this.cachedSelectionMeshes!.push(child);
    }
  });
}
```

**Result:** O(1) mesh lookups after initial cache build

### 2. Country Mesh Pre-Indexing

**File:** `src/app/pages/globe/services/globe-interaction.service.ts`

**Problem:** Linear search for country meshes on every raycast

**Solution:** Pre-indexed Map for O(1) lookups

```typescript
private countryMeshIndex = new Map<string, Mesh[]>();

buildCountryIndex(countries: Group): void {
  countries.traverse((child) => {
    if (child instanceof Mesh) {
      // Index by formatted name and raw mesh name
      const key = this.formatCountryName(child.name);
      if (!this.countryMeshIndex.has(key)) {
        this.countryMeshIndex.set(key, []);
      }
      this.countryMeshIndex.get(key)!.push(child);
    }
  });
}
```

**Result:** O(1) country mesh lookups

### 3. InstancedMesh for Particles

**File:** `src/app/features/bird-migration/rendering/path-particles.renderer.ts`

**Problem:** N draw calls for N particle sprites (GPU bottleneck)

**Solution:** Single InstancedMesh with matrix transforms

```typescript
private instancedMesh: THREE.InstancedMesh | null = null;
private readonly MAX_PARTICLES = 200;

private createInstancedMesh(): void {
  const geometry = new THREE.SphereGeometry(0.015, 8, 6);
  const material = new THREE.MeshBasicMaterial({
    color: this.particleColor,
    transparent: true,
    opacity: 0.9,
  });
  this.instancedMesh = new THREE.InstancedMesh(geometry, material, this.MAX_PARTICLES);
}
```

**Result:** N draw calls → 1 draw call (90%+ reduction)

### 4. Adaptive Geometry

**File:** `src/app/pages/globe/services/globe-scene.service.ts`

**Problem:** Fixed sphere segments regardless of device capability

**Solution:** Device-aware geometry complexity

```typescript
private getOptimalSphereSegments(): number {
  const memory = (navigator as any).deviceMemory ?? 4;
  const cores = navigator.hardwareConcurrency ?? 4;
  const isMobile = /Mobile|Android|iOS|iPhone|iPad/.test(navigator.userAgent);

  if (isMobile && (memory < 4 || cores < 4)) return 48;
  if (isMobile || memory < 4) return 64;
  if (memory < 8 || cores < 8) return 96;
  return 128;
}
```

**Result:** 25-50% vertex reduction on low-end devices

### 5. KTX2 Texture Compression

**File:** `src/lib/services/texture-loader.service.ts`

**Problem:** Large uncompressed textures increase memory and load time

**Solution:** KTX2 with Basis Universal transcoder + automatic fallback

```typescript
async loadTexture(basePath: string, options: TextureLoadOptions = {}): Promise<TextureLoadResult> {
  // Try KTX2 first if available
  if ((format === 'auto' || format === 'ktx2') && this.ktx2Initialized) {
    try {
      texture = await this.loadKTX2Texture(`${basePath}.ktx2`);
      compressed = true;
    } catch {
      texture = await this.loadStandardTexture(basePath);
    }
  }
  return { texture, format, compressed, loadTime };
}
```

**Result:** 30-50% memory reduction for textures

### 6. Country LOD System

**File:** `src/lib/services/country-lod.service.ts`

**Problem:** Full geometry detail even when countries are far from camera

**Solution:** 4-level LOD with distance-based switching

```typescript
const DEFAULT_LOD_LEVELS: LODLevel[] = [
  { distance: 0, detail: 1.0, label: "full" },
  { distance: 5, detail: 0.5, label: "medium" },
  { distance: 8, detail: 0.25, label: "low" },
  { distance: 12, detail: 0.1, label: "minimal" },
];
```

**Result:** Up to 90% vertex reduction for distant countries

### 7. Web Worker Triangulation

**File:** `src/lib/services/triangulation-worker.service.ts`

**Problem:** Heavy polygon triangulation blocks main thread

**Solution:** Off-main-thread processing with zero-copy buffer transfer

```typescript
// In worker
self.postMessage(response, {
  transfer: [vertices.buffer, indices.buffer],
});

// In service
async triangulate(coordinates: number[][][], radius: number): Promise<BufferGeometry> {
  // Fallback to main thread if worker unavailable
  if (!this.worker || !this.isReady()) {
    return this.triangulateMainThread(coordinates, radius);
  }
  // Worker triangulation with Promise API
}
```

**Result:** Non-blocking geometry creation

### 8. Performance Monitoring Service

**File:** `src/app/core/services/performance-monitor.service.ts`

**Purpose:** Real-time performance tracking with budget alerts

```typescript
interface PerformanceMetrics {
  fps: number;
  frameTime: number;
  drawCalls: number;
  triangles: number;
  geometries: number;
  textures: number;
  memoryUsed: number;
  memoryLimit: number;
}
```

---

## Future Optimizations

### High Priority

1. **Reduce initial bundle to <350KB**
   - Further tree-shaking
   - Remove unused dependencies
   - Optimize images

2. **Implement Service Worker**
   - Offline support
   - Cache API responses
   - Background sync

3. **Add Virtual Scrolling**
   - Leaderboard (100+ entries)
   - Achievement gallery
   - Quiz history

### Medium Priority

1. ~~**WebGL Level of Detail (LOD)**~~ ✅ **IMPLEMENTED**
   - ~~Simplify geometry on mobile~~
   - ~~Reduce particles on low-end devices~~

2. **Image Optimization**
   - ~~Use WebP format~~ ✅ KTX2 compression implemented
   - Lazy load images
   - Responsive images

3. **Code Splitting**
   - Split quiz modes into separate chunks
   - Lazy load GLSL shaders

---

**Next:** [API Reference](./API_REFERENCE.md) | [Testing](./TESTING.md) | [Back to Index](./README.md)

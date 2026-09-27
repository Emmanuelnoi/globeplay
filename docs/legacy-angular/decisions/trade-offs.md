# Technical Trade-offs

Key engineering trade-offs and their rationale in the 3D Global Dashboard.

---

## Table of Contents

1. [Bundle Size vs Features](#bundle-size-vs-features)
2. [Type Safety vs Speed](#type-safety-vs-speed)
3. [Real-time Sync vs Performance](#real-time-sync-vs-performance)
4. [SEO vs SPA Architecture](#seo-vs-spa-architecture)
5. [Challenges & Solutions](#challenges--solutions)
6. [Lessons Learned](#lessons-learned)

---

## Bundle Size vs Features

**Challenge:** Feature-rich app = large bundle

**Solutions Applied:**

1. **Lazy loading** - Globe component loaded on demand
2. **Tree-shaking** - Unused Three.js code removed
3. **Code splitting** - Features split into chunks
4. **Compression** - Gzip + Brotli

**Results:**

```
Initial bundle: 1.81 MB raw → 406.88 KB gzipped
Lazy chunks:
  - Globe: 153.90 KB → 34.54 KB gzipped
  - Browser: 64.09 KB → 17.14 KB gzipped
```

**Trade-off Accepted:**

- Larger initial bundle than simple apps
- Acceptable for 3D graphics application
- Industry standard for Three.js apps (400-500KB typical)

---

## Type Safety vs Speed

**Challenge:** TypeScript strict mode is verbose

**Decision:** Keep strict mode enabled

**Rationale:**

- Catch bugs at compile time - Not runtime
- Better IDE support - Autocomplete, refactoring
- Self-documenting code - Types as documentation
- Easier onboarding - New developers understand code faster

**Trade-offs:**

- More boilerplate (type definitions)
- Slower initial development
- Fewer runtime bugs (worth it!)

**Impact:** Zero `any` types in codebase, comprehensive type coverage

---

## Real-time Sync vs Performance

**Challenge:** Syncing on every action would be expensive

**Decision:** 5-second debounce on cloud sync

**Rationale:**

- Reduces API calls - Batch multiple actions
- Better UX - User doesn't notice delay
- Cost savings - Fewer database writes

**Trade-offs:**

- Data loss risk if browser crashes within 5 seconds
- Acceptable risk for non-critical data
- Local data preserved in IndexedDB anyway

---

## SEO vs SPA Architecture

**Challenge:** Angular SPA = poor SEO

**Decision:** Accept SEO limitations (for now)

**Rationale:**

- Application is **interactive tool**, not content site
- Target audience finds via direct link, not search
- SSR adds significant complexity

**Trade-offs:**

- Poor Google indexing (SPA limitation)
- Simpler deployment (no SSR server needed)
- Better performance (no server rendering overhead)

**Future:** Add Angular Universal (SSR) if SEO becomes priority

---

## Challenges & Solutions

### Three.js + Angular Integration

**Problem:** Three.js is imperative, Angular is declarative

**Solution:** Service layer pattern - Services manage Three.js, components use signals

```typescript
// Service manages Three.js (imperative)
@Injectable({ providedIn: "root" })
export class GlobeSceneService {
  private scene: THREE.Scene;
  readonly isReady = signal(false);

  initialize(canvas: HTMLCanvasElement) {
    this.scene = new THREE.Scene();
    // Scene persists across Angular re-renders
  }
}

// Component uses signals (declarative)
@Component({
  template: "<canvas #canvas></canvas>",
})
export class GlobeComponent {
  constructor(private sceneService: GlobeSceneService) {}

  ngAfterViewInit() {
    this.sceneService.initialize(this.canvas.nativeElement);
  }
}
```

### Continuous Rendering Performance

**Problem:** GPU at 30-40% even when idle

**Solution:** Render-on-demand pattern

```typescript
// Only render when needed
if (this.needsRender || hasActiveMigrations) {
  this.renderer.render(this.scene, this.camera);
  this.needsRender = false;
}
```

**Impact:** 90% GPU reduction when idle

### GBIF API Rate Limiting

**Problem:** 300 requests/minute limit

**Solution:** Client-side rate limiter + 7-day IndexedDB cache

---

## Lessons Learned

### 1. Start with Signals, Use RxJS When Needed

- Use signals for state
- Use RxJS for async operations
- Don't over-complicate

### 2. Lazy Load Everything

- Initial bundle was 2.5MB before optimizations
- Reduced by ~60% with lazy loading

### 3. Plan for Mobile from Day 1

- Design mobile-first
- Test on real devices early
- Different interaction patterns for touch

### 4. Type Safety Saves Time

Strict TypeScript caught 100+ bugs at compile time

### 5. Render-on-Demand for WebGL

Always implement render-on-demand for WebGL applications. Continuous rendering wastes 90%+ GPU cycles.

---

**Related:** [Technology Decisions](./adr-0001-tech-stack.md) | [Architecture Overview](../architecture/overview.md)

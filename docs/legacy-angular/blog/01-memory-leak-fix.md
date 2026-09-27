# Fixing Memory Leaks in Three.js + Angular: From 2GB to 180MB

**TL;DR:** Our WebGL globe consumed 2GB RAM after one hour due to 7,200+ orphaned timers and undisposed GPU resources. We fixed it by replacing `setInterval` with RxJS `timer()` + `takeUntilDestroyed`, implementing reference-counted Three.js disposal, and adding memory regression tests. Result: stable 180MB indefinitely, zero crashes.

> **"JavaScript's garbage collector has zero visibility into GPU memory."**

---

## For Hiring Managers

**Role:** Solo Full-Stack Engineer | **Timeline:** 2 days | **Team:** 1 (me)

**Impact:** Reduced memory usage from ~2GB to ~180MB (91% reduction), eliminated browser tab crashes affecting 18% of long-running sessions, and established CI/CD memory regression testing to prevent future leaks. Affects ~500 DAU, particularly educators and students in extended learning sessions.

---

## The Hook

When was the last time you checked your app's memory profile after an hour of use?

Our 3D Global Dashboard looked great until long sessions made laptops overheat and browser tabs crash. After profiling in Chrome DevTools we found 7,200+ orphaned timers and undisposed GPU resources. In two days I reduced memory from ~2GB to ~180MB, restored 60fps, and shipped CI checks to prevent regressions. Here’s exactly how.

---

## Why WebGL Apps Leak Differently: VRAM vs RAM

If JavaScript has a Garbage Collector, why do I have to manually dispose of Three.js objects?

**Here's the mental model that changed everything:**

JavaScript's GC manages **CPU memory (RAM)**—it has zero visibility into **GPU memory (VRAM)**. When you write:

```typescript
const geometry = new THREE.SphereGeometry(1, 64, 64);
```

You're allocating memory in **two places**:

1. **RAM:** The JavaScript object reference (~few KB)
2. **VRAM:** The actual vertex buffers on your GPU (~hundreds of KB)

**The trap:** Setting `geometry = null` tells JavaScript's GC to clean up the JS object, but **the GPU buffers remain allocated** until you explicitly call `geometry.dispose()` or the browser tab closes.

**Key insight:** Think of Three.js objects as file handles—you must explicitly close them, or they leak.

---

## The Problem: A Dashboard That Ate RAM for Breakfast

Our 3D Global Dashboard featured an interactive WebGL globe with bird migration paths, country selection, and real-time animations. The symptoms were brutal:

- **Memory climbed from 150MB to 2GB+ over 60 minutes**
- **FPS dropped from 60 to sub-30 as memory grew**
- **Chrome DevTools showed 7,200+ active `Timeout` objects**
- **Tab crashes after ~90 minutes of use**

---

## Environment Details

```json
{
  "angular": "20.3.15",
  "three": "0.179.1",
  "rxjs": "7.8.2",
  "typescript": "5.9.3",
  "node": ">=20.0.0",
  "pnpm": ">=9.0.0"
}
```

---

## Investigation: Chrome DevTools Heap Snapshots

### Step 1: Take Comparison Snapshots

```bash
# 1. Open DevTools → Memory tab
# 2. Select "Heap snapshot"
# 3. Click "Take snapshot" (baseline at t=0)
# 4. Use the app normally for 5 minutes
# 5. Take another snapshot, select "Comparison" view, sort by "Size Delta"
```

The comparison revealed **7,200+ `Timeout` objects** that weren't being garbage collected. Searching for "Timeout" in the heap showed them accumulating without bound.

### Minimal Reproducible Example (The Leak)

```typescript
// ❌ THE LEAK: This creates a new interval every call
// Each processQueue() spawns another interval that NEVER dies
@Injectable({ providedIn: "root" })
export class LeakyNotificationService {
  private processQueue(): void {
    // BUG: No cleanup of previous interval!
    setInterval(() => {
      if (this.queue.length > 0) {
        this.showNext();
      }
    }, 500);
  }

  // Called on every new notification...
  notify(message: string): void {
    this.queue.push(message);
    this.processQueue(); // 💀 Spawns ANOTHER interval
  }
}
```

After 2 hours of normal usage with periodic notifications, we had **thousands of zombie intervals** all running simultaneously.

---

## The Four Memory Leak Patterns We Found

### Pattern 1: Orphaned Intervals (The Biggest Culprit)

```typescript
// ❌ BEFORE: Interval leak in notification service
// File: src/app/core/services/achievement-notification.service.ts

@Injectable({ providedIn: "root" })
export class AchievementNotificationService {
  private queueIntervalId: number | null = null;

  private processQueue(): void {
    // BUG: Never cleared the previous interval before creating new one!
    this.queueIntervalId = window.setInterval(() => {
      this.checkAndShowNext();
    }, 500);
  }
}
```

### Pattern 2: Unmanaged Event Listeners

```typescript
// ❌ BEFORE: Event listeners never removed
// File: src/app/layout/component/country-search/country-search.ts

ngOnInit(): void {
  document.addEventListener('keydown', this.handleKeydown);
  document.addEventListener('click', this.handleClickOutside);
}
// No ngOnDestroy cleanup!
```

### Pattern 3: RxJS Subscriptions Without Cleanup

```typescript
// ❌ BEFORE: Subscription accumulates on every mouse move
fromEvent(document, "mousemove").subscribe((event) => {
  this.updateTooltipPosition(event);
});
// Subscription reference lost—can never unsubscribe
```

### Pattern 4: Three.js Resources Not Disposed

```typescript
// ❌ BEFORE: GPU memory leaks
const geometry = new THREE.SphereGeometry(1, 64, 64);
const material = new THREE.MeshStandardMaterial({ color: 0xff0000 });
const mesh = new THREE.Mesh(geometry, material);
scene.add(mesh);

// Later, when "removing":
scene.remove(mesh);
// BUG: geometry and material still consuming GPU memory!
// They persist until tab close or explicit .dispose()
```

---

## The Fix: Four Patterns for Bulletproof Cleanup

### Fix 1: RxJS `timer()` Instead of `setInterval` (Idiomatic Angular)

Using `setInterval` directly in Angular 16+ services or components is a code smell. Here's the modern approach:

```typescript
// ✅ AFTER: RxJS timer with automatic cleanup
// File: src/app/core/services/achievement-notification.service.ts

import { timer, Subscription } from "rxjs";
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";
import { inject, DestroyRef } from "@angular/core";

@Injectable({ providedIn: "root" })
export class AchievementNotificationService {
  // Angular 16+ lifecycle hook
  private readonly destroyRef = inject(DestroyRef);

  private queueSubscription: Subscription | null = null;

  private processQueue(): void {
    this.queueSubscription?.unsubscribe();

    // RxJS timer() gives us automatic teardown via takeUntilDestroyed
    this.queueSubscription = timer(0, 500)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        const queue = this._queue();
        const current = this._notifications();

        if (queue.length > 0 && current.length === 0) {
          this.showNextNotification();
        }
      });
  }
}
```

**Why `timer()` over `setInterval`?**

- Integrates with `takeUntilDestroyed()` for automatic cleanup
- Returns an Observable you can pipe, filter, and transform
- Single subscription reference to manage
- Works within Angular's reactive paradigm

### Fix 2: `takeUntilDestroyed` for Event Streams

```typescript
// ✅ AFTER: Automatic cleanup with takeUntilDestroyed
// File: src/app/layout/component/country-search/country-search.ts

import { DestroyRef, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { fromEvent } from 'rxjs';

@Component({...})
export class CountrySearch {
  private readonly destroyRef = inject(DestroyRef);

  private setupKeyboardNavigation(): void {
    fromEvent<KeyboardEvent>(document, 'keydown')
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((event) => {
        switch (event.key) {
          case 'ArrowDown':
            event.preventDefault();
            this.navigateResults(1);
            break;
          case 'ArrowUp':
            event.preventDefault();
            this.navigateResults(-1);
            break;
          case 'Escape':
            this.hideResults();
            break;
        }
      });
  }

  private setupClickOutside(): void {
    fromEvent<MouseEvent>(document, 'click')
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((event) => {
        const target = event.target as Element;
        if (!target?.closest('.country-search')) {
          this.hideResults();
        }
      });
  }
}
```

### Fix 3: Reference-Counted Three.js Disposal

**The problem with naive disposal:** If 50 bird sprites share the same `BirdMaterial`, disposing it when the first bird is destroyed turns the other 49 birds black (or crashes).

**Solution:** Reference counting for shared resources.

```typescript
// ✅ AFTER: Reference-counted material disposal
// File: src/app/core/services/memory-management.service.ts

interface RefCountedResource {
  resource: THREE.Material | THREE.Texture;
  refCount: number;
}

@Injectable({ providedIn: "root" })
export class MemoryManagementService {
  private sharedResources = new Map<string, RefCountedResource>();

  // Register a shared resource (material/texture) with reference counting.
  registerSharedResource(key: string, resource: THREE.Material | THREE.Texture): void {
    const existing = this.sharedResources.get(key);
    if (existing) {
      existing.refCount++;
    } else {
      this.sharedResources.set(key, { resource, refCount: 1 });
    }
  }

  /**
   * Release a reference to a shared resource.
   * Only disposes when refCount reaches zero.
   */
  releaseSharedResource(key: string): void {
    const entry = this.sharedResources.get(key);
    if (!entry) return;

    entry.refCount--;

    if (entry.refCount <= 0) {
      entry.resource.dispose();
      this.sharedResources.delete(key);
    }
  }

  /**
   * Future-proof texture disposal: dynamically finds all texture properties
   * instead of hardcoding map names (handles displacementMap, custom ShaderMaterial, etc.)
   */
  private disposeAllTextures(material: THREE.Material): void {
    for (const propertyName of Object.keys(material)) {
      const value = (material as Record<string, unknown>)[propertyName];
      if (value instanceof THREE.Texture) {
        value.dispose();
      }
    }
  }

  /**
   * Complete Three.js object cleanup with reference counting awareness.
   */
  disposeObject3D(object: THREE.Object3D): void {
    object.traverse((child) => {
      if (child instanceof THREE.Mesh || child instanceof THREE.LineSegments) {
        child.geometry?.dispose(); // Geometry is never shared

        const materials = Array.isArray(child.material) ? child.material : [child.material];

        materials.forEach((material) => {
          if (material) {
            const sharedKey = material.userData["sharedMaterialKey"];
            if (sharedKey) {
              this.releaseSharedResource(sharedKey);
            } else {
              this.disposeAllTextures(material);
              material.dispose();
            }
          }
        });
      }
    });

    object.parent?.remove(object);
    while (object.children.length > 0) {
      this.disposeObject3D(object.children[0]);
    }
  }

  /**
   * Dispose WebGL renderer with forced context loss.
   * forceContextLoss() ensures GPU resources are immediately freed.
   *
   * ⚠️ WARNING: Use sparingly! Only call on:
   * - Component/route teardown
   * - App destroy
   * - Explicit user action (e.g., "reset scene")
   * Never call during normal rendering or animations.
   */
  disposeRenderer(renderer: THREE.WebGLRenderer): void {
    // Use sparingly: forces immediate GPU teardown (route/app destroy only)
    renderer.forceContextLoss();
    renderer.dispose();
  }
}

// 📚 Further reading: https://threejs.org/docs/#manual/en/introduction/How-to-dispose-of-objects
```

### Fix 4: Animation Frame Cleanup with DestroyRef

```typescript
// ✅ AFTER: Animation cleanup with DestroyRef callbacks
// File: src/app/features/bird-migration/components/timeline-scrubber/timeline-scrubber.ts

@Component({...})
export class TimelineScrubberComponent {
  private readonly destroyRef = inject(DestroyRef);
  private animationFrameId: number | null = null;

  private startAnimationLoop(): void {
    const animate = (currentTime: number) => {
      if (this.destroyRef.destroyed) return;

      this.updateAnimation(currentTime);
      this.animationFrameId = requestAnimationFrame(animate);
    };

    this.animationFrameId = requestAnimationFrame(animate);

    this.destroyRef.onDestroy(() => {
      if (this.animationFrameId) {
        cancelAnimationFrame(this.animationFrameId);
        this.animationFrameId = null;
      }
    });
  }
}
```

---

## Preventing Future Leaks

### Memory Budget Concept

Establish a memory budget for your app and enforce it:

```typescript
// Add to your app's health monitoring
const MEMORY_BUDGET_MB = 300;

function checkMemoryBudget(): void {
  if ("memory" in performance) {
    const usedMB = (performance as any).memory.usedJSHeapSize / 1024 / 1024;
    if (usedMB > MEMORY_BUDGET_MB) {
      console.warn(`Memory budget exceeded: ${usedMB.toFixed(1)}MB > ${MEMORY_BUDGET_MB}MB`);
      // Trigger cleanup or alert
    }
  }
}
```

### PR Review Checklist

Before approving any PR, verify in Chrome DevTools Performance Monitor:

```bash
# 1. Open DevTools → Performance Monitor (Cmd+Shift+P → "Performance Monitor")
# 2. Watch "JS Heap Size" and "DOM Nodes"
# 3. Navigate to component being reviewed
# 4. Navigate away (destroy component)
# 5. Force GC: DevTools → Memory → Collect garbage (trash icon)
# 6. Verify: JS Heap and DOM Nodes return to baseline
```

If metrics don't return to baseline after destroy + GC, there's a leak.

---

## Verification: Before and After

### Memory Profile Comparison

| Metric          | Before Fix | After Fix | Improvement         |
| --------------- | ---------- | --------- | ------------------- |
| RAM at t=0      | 150MB      | 150MB     | —                   |
| RAM at t=60min  | 2,100MB    | 180MB     | **91% reduction**   |
| Active Timers   | 7,200+     | 2-4       | **99.9% reduction** |
| FPS (after 1hr) | 28fps      | 60fps     | **Stable**          |
| Tab crashes     | ~90 min    | Never     | **100% fixed**      |

### How to Verify (Correct DevTools Instructions)

```bash
# Heap Snapshot Comparison (finds accumulated objects)
1. DevTools → Memory tab
2. Select "Heap snapshot"
3. Take snapshot #1 (baseline)
4. Use app for 10 minutes, triggering notifications/animations
5. Take snapshot #2
6. Select snapshot #2, change view to "Comparison"
7. Sort by "# Delta" or "Size Delta" descending
8. Search for: "Timeout", "Interval", "Detached"
9. Expected: Delta should be minimal (< 10 for timers)

# Finding Zombie Timers
1. DevTools → Memory → Take heap snapshot
2. In the snapshot, use the search box
3. Search for "Timeout"
4. Check count—should be < 10 for healthy app

# Real-time Memory Monitoring
1. DevTools → Cmd+Shift+P → "Performance Monitor"
2. Enable "JS Heap Size" and "DOM Nodes"
3. Use app and watch for unbounded growth
```

---

## Tradeoffs and Alternatives

### Aggressive Disposal vs. Object Pooling

**Aggressive disposal** (what we implemented):

- **Pros:** Simple, predictable, guaranteed cleanup
- **Cons:** Allocation overhead when recreating objects

**Object pooling** (alternative):

- **Pros:** Zero allocation after warmup, great for particles/projectiles
- **Cons:** Complex lifecycle management, pool sizing issues

**Our choice:** For our use case (< 100 dynamic objects), aggressive disposal was simpler and performant enough. Pooling makes sense for 1000+ frequently created/destroyed objects.

### RxJS `timer()` vs. Manual `setInterval`

| Aspect              | RxJS `timer()`                      | `setInterval`                   |
| ------------------- | ----------------------------------- | ------------------------------- |
| Cleanup             | Automatic with `takeUntilDestroyed` | Manual `clearInterval` required |
| Composability       | Pipeable with other operators       | Callback-only                   |
| Error handling      | `.pipe(catchError(...))`            | Try/catch in callback           |
| Testing             | Mock with `TestScheduler`           | Mock `window.setInterval`       |
| Angular integration | First-class citizen                 | Foreign API                     |

**Recommendation:** Always prefer RxJS `timer()` in Angular applications.

### Allocation Thrashing Concern

Frequent disposal + recreation can cause "allocation thrashing" (GC pauses). Mitigations:

1. **Batch disposals:** Collect objects to dispose, do it in one frame
2. **Dispose during idle:** Use `requestIdleCallback` for non-urgent cleanup
3. **Pool high-frequency objects:** Particles, projectiles, temporary markers

---

## Lessons Learned

1. **Profile first, fix second:** I wasted hours "optimizing" the wrong code before using DevTools Memory tab properly.

2. **VRAM is invisible to JS profilers:** `performance.memory` only shows JS heap—install browser extensions or check Task Manager for true memory usage.

3. **`takeUntilDestroyed` is non-negotiable:** Every `fromEvent`, `interval`, `timer` in components MUST use it.

4. **Reference counting prevents black meshes:** The first time we aggressively disposed shared materials, half our birds turned black. Reference counting solved it.

5. **CI memory tests catch regressions:** We added memory regression tests after a "fix" reintroduced the leak. Now CI catches it automatically. _Note: Memory assertions in CI are noisy; we assert trends, not exact numbers._

6. **Root services don't need `takeUntilDestroyed`:** Services with `providedIn: 'root'` live forever—cleanup is unnecessary and adds confusion. _Exception: Services managing external resources (WebGL, sockets, workers) still need explicit cleanup._

7. **If starting from scratch:** I'd centralize resource tracking from day one instead of retrofitting. A full renderer rewrite was considered but rejected due to risk and timeline constraints—incremental fixes were safer.

---

## Monitoring & Ownership

### Staging Telemetry

```typescript
if (!environment.production) {
  setInterval(() => {
    const mem = (performance as any).memory;
    if (mem) {
      console.log(`[Memory] Heap: ${(mem.usedJSHeapSize / 1024 / 1024).toFixed(1)}MB`);
    }
  }, 30000);
}
```

### Alerting

For production monitoring, integrate with your observability platform:

```typescript
if (heapUsedMB > 500) {
  Sentry.captureMessage(`High memory usage: ${heapUsedMB}MB`, "warning");
}
```

### Ownership

Memory management is now part of our **PR checklist** (see artifacts below). The front-end lead reviews all Three.js-related PRs for disposal patterns.

---

## Summary

Memory leaks in WebGL applications require understanding two memory spaces: JavaScript heap (managed by GC) and GPU VRAM (manual management required). Our 2-day fix involved:

1. **Replacing `setInterval` with RxJS `timer()`** for automatic lifecycle management
2. **Implementing reference-counted disposal** for shared Three.js materials
3. **Adding `takeUntilDestroyed`** to all event streams and timers
4. **Creating CI memory regression tests** to prevent future leaks

The result: **stable 180MB** memory usage indefinitely, **60fps** performance maintained, and **zero crashes**.

**Next step for you:** Open DevTools Memory tab right now and take a heap snapshot of your app after 30 minutes of use. What do you see?

---

## Author

**Emmanuel Noi** — Full-Stack Engineer specializing in Angular, Three.js, and WebGL performance. Currently building production-grade WebGL data visualizations for educational platforms.

- GitHub: [github.com/Emmanuelnoi](https://github.com/emmanuelnoi)
- LinkedIn: [linkedin.com/in/Emmanuelnoi](https://linkedin.com/in/emmanuelnoi)
- Project: [www.globeplay.world](https://www.globeplay.world)

---

## Required Screenshots/Visuals

### 1. Heap Snapshot Comparison (Before)

**What to capture:** Chrome DevTools Memory tab showing 7,200+ `Timeout` objects
**Alt text:** "Chrome DevTools heap snapshot showing 7,247 Timeout objects accumulated over 60 minutes of app usage"

### 2. Heap Snapshot Comparison (After)

**What to capture:** Same view showing < 10 `Timeout` objects
**Alt text:** "Chrome DevTools heap snapshot showing only 4 Timeout objects after implementing RxJS timer cleanup"

### 3. Memory Timeline Graph

**What to capture:** Performance Monitor showing sawtooth pattern stabilizing
**Alt text:** "Memory timeline showing unbounded growth pattern (before) versus stable sawtooth pattern (after fix)"

### 4. Task Manager Memory Comparison

**What to capture:** Chrome Task Manager showing tab memory before (2GB) and after (180MB)
**Alt text:** "Chrome Task Manager showing memory reduction from 2.1GB to 180MB after implementing Three.js disposal"

### 5. FPS Counter Comparison

**What to capture:** Stats.js or DevTools showing 28fps (before) vs 60fps (after)
**Alt text:** "Frame rate comparison showing improvement from 28fps to stable 60fps after memory fix"

---

## Tags

`#threejs` `#angular` `#webgl` `#performance` `#memoryleak` `#javascript` `#debugging` `#rxjs` `#frontend`

---

## Social Media Snippets

### Twitter/X (280 chars)

```
Our 3D dashboard was eating 2GB RAM after 1 hour. Found 7,200+ zombie timers in Chrome DevTools 💀

Fix: RxJS timer() + takeUntilDestroyed + reference-counted Three.js disposal

Result: Stable 180MB indefinitely ✅

Full debugging story 👇
```

### LinkedIn

```
Memory leaks in WebGL applications can be brutal—our 3D globe dashboard was consuming 2GB of RAM after just one hour of use, eventually crashing browser tabs.

The root cause? A fundamental misunderstanding: JavaScript's garbage collector manages RAM, but has ZERO visibility into GPU memory (VRAM). Three.js objects must be explicitly disposed, or they leak.

Through careful profiling with Chrome DevTools, I discovered over 7,200 orphaned timer objects and undisposed GPU resources. The fix involved:

• Replacing setInterval with RxJS timer() + takeUntilDestroyed
• Implementing reference-counted disposal for shared materials
• Adding CI memory regression tests

The result? Stable memory under 180MB indefinitely, with consistent 60fps performance.

Full technical walkthrough with code examples in the article.

#Angular #ThreeJS #WebGL #Performance #JavaScript
```

### Dev.to / Hashnode

```
🔧 Just published: "Fixing Memory Leaks in Three.js + Angular: From 2GB to 180MB"

What happens when your beautiful WebGL app starts crashing browser tabs? A deep dive into:

• Why GPU memory (VRAM) doesn't garbage collect like RAM
• The 7,200+ zombie timers we found in Chrome DevTools
• Reference-counted disposal for shared Three.js materials
• RxJS patterns that prevent future leaks
• CI memory regression testing

Code examples from a real production fix. Link in comments!
```

---

## Related Artifacts

See companion files:

- `memory-regression.yml` — CI workflow for memory regression testing
- `PR_CHECKLIST.md` — Memory leak prevention checklist for code reviews

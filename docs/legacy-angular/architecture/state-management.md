# State Management

Angular Signals-based state management patterns, offline-first architecture, and reactive data flow.

---

## Table of Contents

1. [State Management Strategy](#state-management-strategy)
2. [Signal Patterns](#signal-patterns)
3. [Service Layer Pattern](#service-layer-pattern)
4. [Offline-First Architecture](#offline-first-architecture)
5. [Dependency Injection](#dependency-injection)

---

## State Management Strategy

**Pattern:** Signals + Effects + Computed (Angular 20+)

### Why Signals Over RxJS?

| Aspect             | Signals           | RxJS BehaviorSubject      |
| ------------------ | ----------------- | ------------------------- |
| **Subscription**   | Automatic         | Manual (must unsubscribe) |
| **Memory leaks**   | Prevented         | Possible if forgotten     |
| **Reactivity**     | Fine-grained      | Component-level           |
| **Learning curve** | Low               | Higher                    |
| **Use case**       | Synchronous state | Async streams, HTTP       |

**Decision:** Use Signals for state management, RxJS for async operations (HTTP, timers, complex streams).

---

## Signal Patterns

### Basic Signal Pattern

```typescript
@Component({
  selector: "app-globe",
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GlobeComponent {
  // Signal-based state
  readonly selectedCountry = signal<string | null>(null);
  readonly isLoading = signal(true);

  // Computed values (memoized automatically)
  readonly countryData = computed(() => {
    const code = this.selectedCountry();
    return code ? this.countryService.getCountry(code) : null;
  });

  // Dependency injection
  private readonly sceneService = inject(GlobeSceneService);
}
```

### State Container Pattern

```typescript
class QuizState {
  // Writable signals (private setters)
  readonly #score = signal(0);
  readonly #streak = signal(0);
  readonly #questions = signal<Question[]>([]);

  // Public read-only signals
  readonly score = this.#score.asReadonly();
  readonly streak = this.#streak.asReadonly();

  // Computed values
  readonly percentageComplete = computed(() => {
    const total = this.#questions().length;
    return total > 0 ? (this.score() / total) * 100 : 0;
  });

  // Effects for side effects
  constructor() {
    effect(() => {
      if (this.streak() >= 10) {
        this.achievementsService.unlock("STREAK_MASTER");
      }
    });
  }
}
```

### Signal Benefits

- **Automatic memoization** with `computed()`
- **No manual subscriptions** to manage
- **Fine-grained reactivity** (only affected components re-render)
- **Clear data flow:** signals → computed → effects

---

## Service Layer Pattern

**Pattern:** Singleton services with `providedIn: 'root'`

### Service Categories

1. **Core Services** - Shared across features (auth, logging, error handling)
2. **Feature Services** - Scoped to specific features (quiz state, migration data)
3. **Utility Services** - Helpers and adapters (GBIF adapter, rate limiter)

### Example: Reactive Service

```typescript
@Injectable({ providedIn: "root" })
export class CloudSyncService {
  // Injected dependencies
  private readonly supabase = inject(SupabaseService);
  private readonly userStats = inject(UserStatsService);

  // Signal-based state
  readonly syncStatus = signal<"idle" | "syncing" | "synced" | "error">("idle");

  // Effects for automatic sync
  constructor() {
    effect(() => {
      if (this.supabase.isAuthenticated()) {
        this.syncFromCloud();
      }
    });
  }
}
```

---

## Offline-First Architecture

**Pattern:** IndexedDB (local) + Supabase (cloud) with sync

### Data Flow

```
User Action → Local State Update → IndexedDB Write → Debounced Cloud Sync
```

### Implementation

```typescript
class CloudSyncService {
  private syncDebounceTimer: ReturnType<typeof setTimeout> | null = null;

  // Debounced sync (5 seconds after last action)
  requestSync(): void {
    if (this.syncDebounceTimer) {
      clearTimeout(this.syncDebounceTimer);
    }

    this.syncDebounceTimer = setTimeout(() => {
      this.syncToCloud();
    }, 5000);
  }

  async syncToCloud(): Promise<void> {
    if (!this.supabase.isAuthenticated()) return;

    // Upload local data
    const sessions = await this.userStats.getAllSessions();
    await this.supabase.uploadSessions(sessions);
  }
}
```

### Benefits

- **Works offline** - All features functional without network
- **Efficient** - Batched uploads, 5-second debounce
- **Resilient** - Local-first, cloud backup
- **Fast UI** - Optimistic updates

---

## Dependency Injection

**Pattern:** Constructor injection with Angular DI

```typescript
@Injectable({ providedIn: "root" })
export class GlobeSceneService {
  // Inject dependencies
  private readonly logger = inject(LoggerService);
  private readonly errorHandler = inject(GlobalErrorHandler);
  private readonly memoryManager = inject(MemoryManagementService);

  constructor() {
    this.logger.info("GlobeSceneService initialized");
  }

  ngOnDestroy(): void {
    this.disposeScene();
  }
}
```

### Benefits

- **Testability** - Easy to mock dependencies
- **Loose coupling** - Services don't create their own dependencies
- **Single Responsibility** - Each service has one job
- **Automatic lifecycle** - Angular manages creation/destruction

---

## Comparison: Old vs New

```typescript
// ❌ Old way (RxJS BehaviorSubject)
class OldService {
  private selectedCountry$ = new BehaviorSubject<string | null>(null);
  readonly selectedCountry = this.selectedCountry$.asObservable();

  selectCountry(code: string): void {
    this.selectedCountry$.next(code);
  }
  // Need to unsubscribe in component!
}

// ✅ New way (Signals)
class NewService {
  readonly selectedCountry = signal<string | null>(null);

  selectCountry(code: string): void {
    this.selectedCountry.set(code);
  }
  // No unsubscribe needed!
}
```

---

**Related:** [Overview](./overview.md) | [Services](./services.md) | [Components](./components.md)

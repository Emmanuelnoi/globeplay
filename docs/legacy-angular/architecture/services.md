# Services - 3D Global Dashboard

Complete reference for all service layers in the application.

---

## Service Overview

**Total Services:** 41

- Core Services: 20 (+1 PerformanceMonitorService)
- Globe Services: 9
- Bird Migration Services: 7
- Quiz Services: 2
- Library Services: 3 (TextureLoaderService, CountryLODService, TriangulationWorkerService)

---

## Core Services (19 total)

### Authentication & Sync

#### SupabaseService

**File:** `src/app/core/services/supabase.service.ts`

**Purpose:** Supabase client, authentication, database operations

**Key Methods:**

```typescript
- signUp(email, password): Promise<User>
- signIn(email, password): Promise<User>
- signOut(): Promise<void>
- isAuthenticated(): boolean
- currentUser(): User | null
- uploadSessions(sessions): Promise<void>
- fetchSessions(): Promise<QuizSession[]>
```

#### CloudSyncService

**File:** `src/app/core/services/cloud-sync.service.ts`

**Purpose:** Background synchronization orchestration

**Key Methods:**

```typescript
- requestSync(): void  // Debounced 5 seconds
- syncToCloud(): Promise<void>
- syncFromCloud(): Promise<void>
- getSyncStatus(): SyncStatus
```

**Signals:**

```typescript
- syncStatus: Signal<'idle' | 'syncing' | 'synced' | 'error'>
- lastSyncTime: Signal<Date | null>
- syncError: Signal<Error | null>
```

#### UserStatsService

**File:** `src/app/core/services/user-stats.service.ts`

**Purpose:** User statistics management

**Key Methods:**

```typescript
- getStats(): Promise<UserStatsV1 | null>
- saveSession(session): Promise<void>
- getAllSessions(): Promise<QuizSession[]>
- exportData(): Promise<ExportData>
- clearAllData(): Promise<void>
```

### Gamification

#### AchievementsService

**Purpose:** 14 achievements across 5 categories

**Key Methods:**

```typescript
- updateProgress(achievementId, progress): void
- getAllAchievements(): Achievement[]
- getAchievement(id): Achievement | undefined
- getUnlockedAchievements(): Achievement[]
```

**Signals:**

```typescript
- achievements: Signal<Achievement[]>
- unlockedCount: Signal<number>
- percentageComplete: Signal<number>
- recentUnlocks: Signal<Achievement[]>
```

#### LeaderboardService

**Purpose:** Global, weekly, monthly rankings

**Key Methods:**

```typescript
- refreshAllLeaderboards(): Promise<void>
- loadLeaderboard(type, mode?, limit?): Promise<void>
- updateMyEntry(): Promise<void>
- getTopEntries(type, limit): LeaderboardEntry[]
```

#### CountryDiscoveryService

**Purpose:** Exploration tracking

**Key Methods:**

```typescript
- trackDiscovery(code, name, method): Promise<void>
- getStats(): Promise<DiscoveryStats>
- isDiscovered(code): boolean
```

**Signals:**

```typescript
- discoveries: Signal<CountryDiscovery[]>
- totalDiscovered: Signal<number>
- percentageExplored: Signal<number>
```

---

## Globe Services (9 total)

### GlobeSceneService (479 LOC)

**File:** `src/app/pages/globe/services/globe-scene.service.ts`

**Purpose:** Three.js scene, camera, renderer, lighting

**Key Methods:**

```typescript
- initialize(canvas): void
- addCountryMesh(mesh): void
- removeCountryMesh(code): void
- setCountryColor(code, color): void
- render(): void
- dispose(): void
```

### GlobeInteractionService (754 LOC)

**Purpose:** Mouse/touch interaction, raycasting

**Key Methods:**

```typescript
- enableInteractions(): void
- disableInteractions(): void
- onMouseMove(event): void
- onMouseClick(event): void
- raycastCountries(mouse): string | null
```

### GlobeCountrySelectionService (596 LOC)

**Purpose:** Country selection logic

**Key Methods:**

```typescript
- selectCountry(code): void
- clearSelection(): void
- highlightCountry(code): void
- getSelectedCountry(): string | null
```

---

## Bird Migration Services (7 total)

### GBIFAdapterService

**Purpose:** GBIF API wrapper

**Key Methods:**

```typescript
- fetchOccurrences(speciesKey): Promise<Occurrence[]>
- searchSpecies(query): Promise<Species[]>
- getSpeciesDetails(key): Promise<SpeciesDetails>
```

### MigrationVisualizationService

**Purpose:** Migration rendering orchestration

**Key Methods:**

```typescript
- loadMigration(speciesCode): Promise<void>
- clearMigrations(): void
- setVisualizationStyle(style): void
- playAnimation(): void
- pauseAnimation(): void
```

---

## Quiz Services (2 total)

### QuestionGeneratorService

**Purpose:** Dynamic question generation

**Key Methods:**

```typescript
- generateQuestions(mode, difficulty, count): Question[]
- generateQuestion(mode, difficulty): Question
```

**Question Types:**

- Find Country (1 type)
- Capital Match (1 type)
- Flag ID (1 type)
- Facts Guess (12 types)

---

## Performance Services

### PerformanceMonitorService

**File:** `src/app/core/services/performance-monitor.service.ts`

**Purpose:** Real-time performance tracking and budget enforcement

**Key Methods:**

```typescript
- startMonitoring(renderer): void
- stopMonitoring(): void
- updateMetrics(): void
- getMetrics(): PerformanceMetrics
- getAverages(): PerformanceMetrics
- isWithinBudget(): boolean
- registerBudgetCallback(callback): void
```

**Signals:**

```typescript
- metrics: Signal<PerformanceMetrics>
- isMonitoring: Signal<boolean>
```

**Tracked Metrics:**

- FPS (frames per second)
- Frame time (ms)
- Draw calls
- Triangle count
- Geometry count
- Texture count
- Memory usage (MB)

---

## Library Services (3 total)

### TextureLoaderService

**File:** `src/lib/services/texture-loader.service.ts`

**Purpose:** KTX2 compressed texture loading with automatic fallback

**Key Methods:**

```typescript
- initializeKTX2(renderer): void
- loadTexture(basePath, options?): Promise<TextureLoadResult>
- loadTextures(paths): Promise<TextureLoadResult[]>
- preload(paths): Promise<void>
- isKTX2Supported(): boolean | null
- getStats(): TextureLoadStats
- clearCache(): void
- dispose(): void
```

**Features:**

- KTX2/Basis Universal transcoder support
- Automatic format detection
- Memory-efficient texture caching
- Performance statistics tracking

### CountryLODService

**File:** `src/lib/services/country-lod.service.ts`

**Purpose:** Level of Detail management for country meshes

**Key Methods:**

```typescript
- registerCountry(name, mesh): void
- registerCountryGroup(group): void
- update(camera): void
- forceUpdateAll(lodLevel): void
- setEnabled(enabled): void
- setLODLevels(levels): void
- getStats(): LODStats
- getEnabled(): boolean
- dispose(): void
```

**LOD Levels:**

| Level | Distance | Detail | Label   |
| ----- | -------- | ------ | ------- |
| 0     | 0        | 100%   | full    |
| 1     | 5        | 50%    | medium  |
| 2     | 8        | 25%    | low     |
| 3     | 12       | 10%    | minimal |

### TriangulationWorkerService

**File:** `src/lib/services/triangulation-worker.service.ts`

**Purpose:** Off-main-thread polygon triangulation

**Key Methods:**

```typescript
- triangulate(coordinates, radius?): Promise<BufferGeometry>
- triangulateAll(polygons): Promise<BufferGeometry[]>
- workerReady(): boolean
- getStats(): TriangulationStats
- resetStats(): void
- terminate(): void
```

**Worker File:** `src/lib/workers/triangulation.worker.ts`

**Features:**

- Web Worker for non-blocking triangulation
- Zero-copy buffer transfer (Transferable)
- Automatic fallback to main thread
- Earcut algorithm for polygon triangulation
- Proper winding order handling for holes

---

**Next:** [Components](./COMPONENTS.md) | [API Reference](./API_REFERENCE.md) | [Back to Index](./README.md)

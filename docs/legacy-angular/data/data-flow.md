# Data Flow & Caching

Data flow patterns, caching strategies, and offline-first architecture.

---

## Table of Contents

1. [Data Flow Architecture](#data-flow-architecture)
2. [Caching Strategy](#caching-strategy)
3. [IndexedDB Databases](#indexeddb-databases)
4. [Cloud Sync](#cloud-sync)

---

## Data Flow Architecture

### Local-First Pattern

```
User Action → Local State Update → IndexedDB Write → Debounced Cloud Sync
```

### Data Sources

| Source         | Data Type          | Cache TTL | Fallback    |
| -------------- | ------------------ | --------- | ----------- |
| **IndexedDB**  | Quiz sessions      | 7 days    | Memory      |
| **Supabase**   | User profiles      | 5 min     | IndexedDB   |
| **GBIF API**   | Bird migrations    | 7 days    | Cache only  |
| **World Bank** | Country statistics | 7 days    | Static data |

---

## Caching Strategy

### Multi-Layer Cache

```
1. Memory Cache (hot data) → Instant
2. IndexedDB (7-day TTL) → <50ms
3. Service Worker (static assets) → <100ms
4. Network (fallback) → 500-2000ms
```

### Cache Hit Rate

- **Country data:** 95%+ (rarely changes)
- **Quiz sessions:** 100% (local-first)
- **Bird migrations:** 89% (7-day cache)
- **Leaderboards:** 70% (5-min cache)

### IndexedDB Caching

```typescript
async getCachedData(key: string): Promise<any> {
  const db = await this.openDB();
  const cached = await db.get("cache", key);

  if (cached && !this.isExpired(cached)) {
    return cached.value;
  }

  return null;
}

async setCachedData(key: string, value: any, ttl = 7 * 24 * 60 * 60 * 1000) {
  const db = await this.openDB();
  await db.put(
    "cache",
    {
      value,
      expiresAt: Date.now() + ttl,
    },
    key
  );
}
```

---

## IndexedDB Databases

### Database Overview

The application uses 6 IndexedDB databases:

| Database              | Purpose                    | TTL    |
| --------------------- | -------------------------- | ------ |
| `quiz_sessions`       | Quiz game history          | 7 days |
| `user_stats`          | Aggregated user statistics | 7 days |
| `country_discoveries` | Exploration tracking       | 7 days |
| `api_cache`           | External API responses     | 7 days |
| `gbif_cache`          | Bird migration data        | 7 days |
| `achievements`        | Achievement progress       | 7 days |

### Cache Versioning

```typescript
// Unified cache version management
readonly cacheVersion = signal(1);

async migrate(): Promise<void> {
  const currentVersion = await this.getStoredVersion();

  if (currentVersion < this.cacheVersion()) {
    await this.clearAllCaches();
    await this.setStoredVersion(this.cacheVersion());
  }
}
```

---

## Cloud Sync

### Sync Flow

```mermaid
graph TD
    A[Local Change] --> B[Update IndexedDB]
    B --> C[Request Sync]
    C --> D{Debounce 5s}
    D -->|Timer expires| E[Upload to Supabase]
    E --> F{Success?}
    F -->|Yes| G[Update syncStatus]
    F -->|No| H[Retry with backoff]
```

### Sync Implementation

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

    this.syncStatus.set("syncing");

    try {
      const sessions = await this.userStats.getAllSessions();
      await this.supabase.uploadSessions(sessions);
      this.syncStatus.set("synced");
    } catch (error) {
      this.syncStatus.set("error");
    }
  }
}
```

### Conflict Resolution

**Strategy:** Last-write-wins with timestamp comparison

```typescript
async mergeData(local: Session[], remote: Session[]): Promise<Session[]> {
  const merged = new Map<string, Session>();

  // Add all remote sessions
  for (const session of remote) {
    merged.set(session.id, session);
  }

  // Override with newer local sessions
  for (const session of local) {
    const existing = merged.get(session.id);
    if (!existing || session.updatedAt > existing.updatedAt) {
      merged.set(session.id, session);
    }
  }

  return Array.from(merged.values());
}
```

---

**Related:** [Database Schema](./database.md) | [API Reference](./api.md)

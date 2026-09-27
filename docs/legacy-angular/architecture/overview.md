# Architecture Overview

High-level system architecture, technology stack, and core design principles for the 3D Global Dashboard.

---

## Table of Contents

1. [System Overview](#system-overview)
2. [Core Principles](#core-principles)
3. [Technology Stack](#technology-stack)
4. [Architecture Layers](#architecture-layers)

**Related docs:** [System Diagram](./system-diagram.md) | [State Management](./state-management.md) | [Rendering](./rendering.md)

---

## System Overview

The 3D Global Dashboard is a **production-ready**, client-side web application built with Angular 20 that provides:

- **Interactive 3D Globe** - WebGL-rendered Earth with 241 countries
- **Bird Migration Visualization** - Real scientific data from GBIF (45+ species)
- **Quiz Game System** - 5 game modes with scoring and analytics
- **Gamification** - Achievements, leaderboards, and user progression
- **Cloud Synchronization** - Automatic background sync with Supabase

---

## Core Principles

1. **Performance First** - GPU-accelerated rendering, lazy loading, efficient state management
2. **Type Safety** - TypeScript strict mode, zero `any` types
3. **Modern Angular** - Standalone components, signals-based reactivity
4. **Offline-First** - IndexedDB local storage with cloud sync
5. **Accessibility** - WCAG 2.1 AA compliant, keyboard navigation
6. **Developer Experience** - Comprehensive typing, clear separation of concerns

---

## Technology Stack

### Frontend: Angular 20

| Reason                    | Details                                      |
| ------------------------- | -------------------------------------------- |
| **Type Safety**           | Built-in TypeScript support with strict mode |
| **Signals**               | Modern reactive programming (v20+)           |
| **Standalone Components** | No need for NgModules, cleaner architecture  |
| **Dependency Injection**  | Excellent service layer pattern              |
| **Tooling**               | Best-in-class CLI, DevTools, and ecosystem   |

**Alternatives considered:** React (lacks built-in DI), Vue (smaller 3D ecosystem), Svelte (less mature state management)

### 3D Rendering: Three.js 0.179.1

| Reason                | Details                                    |
| --------------------- | ------------------------------------------ |
| **Industry Standard** | Most popular WebGL library                 |
| **Performance**       | GPU-accelerated rendering                  |
| **Ecosystem**         | Extensive examples, loaders, and utilities |
| **Flexibility**       | Low-level control for custom rendering     |

**Alternatives considered:** Babylon.js (heavier bundle), Cesium (too GIS-specialized)

### Backend: Supabase 2.76.1

| Reason                 | Details                                         |
| ---------------------- | ----------------------------------------------- |
| **PostgreSQL**         | Powerful relational database with JSONB support |
| **Row Level Security** | Built-in data access policies                   |
| **Real-time**          | WebSocket subscriptions for live updates        |
| **Authentication**     | Email/password + OAuth out of the box           |

**Alternatives considered:** Firebase (NoSQL limitations), AWS Amplify (complex setup)

### Package Manager: pnpm

| Reason              | Details                                           |
| ------------------- | ------------------------------------------------- |
| **Speed**           | 2-3x faster than npm                              |
| **Disk Efficiency** | Saves disk space with content-addressable storage |
| **Strict**          | Prevents phantom dependencies                     |

---

## Architecture Layers

### 1. Presentation Layer (Components)

```
src/app/
├── pages/              # Page-level components
├── features/           # Feature components (quiz, bird-migration)
├── layout/             # Layout components (sidebar, tooltip)
└── shared/             # Reusable components
```

**Key Principles:**

- Use `ChangeDetectionStrategy.OnPush` for performance
- Keep component logic minimal, delegate to services
- Use signals for reactive state

### 2. Service Layer (Business Logic)

```
src/app/core/services/
├── Authentication & Sync (supabase, cloud-sync, user-stats)
├── Gamification (achievements, leaderboard, country-discovery)
├── UI State (navigation-state, sidebar-state)
└── Core Utilities (logger, error-notification, memory-management)
```

**Key Principles:**

- Services are singletons (`providedIn: 'root'`)
- Single responsibility per service
- Expose signals for reactive state

### 3. Data Layer (Persistence)

```
Browser → IndexedDB (IDB) → Cloud Sync Service → Supabase → PostgreSQL
```

**IndexedDB Schema:**

- `quiz_sessions` - Local quiz sessions
- `user_stats` - Aggregated user statistics
- `country_discoveries` - Exploration tracking
- `migration_cache` - GBIF API cache (7-day TTL)

### 4. Integration Layer (External APIs)

- **GBIF API:** 300 requests/minute, 7-day cache TTL
- **World Bank API:** No explicit limit (polite use)

---

## Key Design Decisions

| Decision                       | Rationale                                                                 |
| ------------------------------ | ------------------------------------------------------------------------- |
| **Standalone Components**      | Simpler architecture, better tree-shaking, Angular's recommended approach |
| **Signals over RxJS**          | Simpler mental model, automatic cleanup, fine-grained reactivity          |
| **Three.js over alternatives** | Industry standard, flexible, smaller bundle than Babylon.js/Cesium        |
| **Supabase over Firebase**     | PostgreSQL power, SQL queries, Row Level Security, open source            |
| **pnpm over npm**              | Faster CI/CD, prevents dependency issues                                  |

---

**Next:** [System Diagram](./system-diagram.md) | [State Management](./state-management.md) | [Components](./components.md)

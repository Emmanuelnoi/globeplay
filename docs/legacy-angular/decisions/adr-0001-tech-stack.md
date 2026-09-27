# ADR-0001: Technology Stack

Architecture Decision Record for the 3D Global Dashboard technology choices.

---

## Status

**Accepted** - January 2025

---

## Context

Building an interactive 3D globe application with quiz features, bird migration visualization, and cloud sync capabilities requires careful technology selection.

---

## Decisions

### 1. Angular 20 Standalone Components vs NgModules

**Decision:** Use standalone components exclusively

**Rationale:**

- **Simpler architecture** - No NgModule boilerplate
- **Better tree-shaking** - Unused components removed automatically
- **Easier lazy loading** - Component-level code splitting
- **Future-proof** - Angular's recommended direction

**Impact:** Reduced bundle size by ~5%

---

### 2. Signals vs RxJS for State Management

**Decision:** Use Angular signals as primary state solution, RxJS for async operations

**Rationale:**

- **Automatic dependency tracking** - No manual subscriptions
- **Memoized computed values** - Performance boost
- **No memory leaks** - Automatic cleanup
- **Simpler mental model** - Easier for developers

**When we use RxJS:**

- HTTP requests (Angular HttpClient)
- Timers and intervals
- Complex async streams
- Supabase real-time subscriptions

---

### 3. Three.js vs Alternatives

**Decision:** Use Three.js for 3D rendering

| Library      | Bundle Size | Decision   |
| ------------ | ----------- | ---------- |
| **Three.js** | ~600KB      | **Chosen** |
| Babylon.js   | ~1.2MB      | Rejected   |
| Cesium       | ~2MB        | Rejected   |

**Rationale:**

- Industry standard (100k+ GitHub stars)
- Flexible, low-level control
- Smaller bundle than alternatives
- Active community and support

**Impact:** Initial bundle = 406KB gzipped

---

### 4. Supabase vs Alternatives

**Decision:** Use Supabase for backend

| Backend      | Database   | RLS | Real-time | Decision   |
| ------------ | ---------- | --- | --------- | ---------- |
| **Supabase** | PostgreSQL | Yes | Yes       | **Chosen** |
| Firebase     | Firestore  | No  | Yes       | Rejected   |
| AWS Amplify  | DynamoDB   | No  | No        | Rejected   |

**Rationale:**

- PostgreSQL for complex queries
- Row Level Security for authorization
- Real-time WebSocket subscriptions
- Open source, no vendor lock-in
- Generous free tier

---

### 5. pnpm vs npm/yarn

**Decision:** Use pnpm as package manager

**Rationale:**

- **2-3x faster** installs than npm
- **Disk efficiency** - Content-addressable storage
- **Strict** - Prevents phantom dependencies
- **Better workspaces** - Ideal for monorepos

**Impact:** CI/CD pipeline ~25% faster

---

### 6. Vitest vs Jest

**Decision:** Use Vitest for testing

**Rationale:**

- 10x faster than Jest
- Native Vite integration
- Built-in coverage with v8
- Better TypeScript support

---

### 7. Playwright vs Cypress

**Decision:** Use Playwright for E2E testing

**Rationale:**

- Cross-browser support (Chrome, Firefox, Safari)
- Mobile viewport testing
- Better auto-waiting
- Trace viewer for debugging

---

## Consequences

### Positive

- Fast development experience
- Small bundle size for a 3D app
- No vendor lock-in
- Strong type safety
- Fast CI/CD builds

### Negative

- Learning curve for Signals (new feature)
- Smaller Supabase ecosystem vs Firebase
- pnpm less common in enterprise

### Risks

- Angular signals are relatively new
- Supabase is growing but smaller than Firebase

---

## Related

- [Trade-offs](./trade-offs.md)
- [Architecture Overview](../architecture/overview.md)
- [Performance](../architecture/performance.md)

---

## References

- [Angular Signals Documentation](https://angular.dev/guide/signals)
- [Three.js Documentation](https://threejs.org/docs/)
- [Supabase Documentation](https://supabase.com/docs)
- [pnpm Documentation](https://pnpm.io/)

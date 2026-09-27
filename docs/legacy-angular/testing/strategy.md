# Testing Strategy

Testing philosophy, test pyramid, and tools used in the 3D Global Dashboard.

---

## Table of Contents

1. [Testing Philosophy](#testing-philosophy)
2. [Testing Tools](#testing-tools)
3. [Coverage Goals](#coverage-goals)
4. [Running Tests](#running-tests)

---

## Testing Philosophy

### Testing Pyramid

```mermaid
graph TD
    A[E2E Tests<br/>3 test files<br/>17 test cases] --> B[Integration Tests<br/>2 test files<br/>50+ test cases]
    B --> C[Unit Tests<br/>28 test files<br/>500+ test cases]

    style A fill:#ff6b6b
    style B fill:#feca57
    style C fill:#48dbfb
```

**Strategy:**

- **70% Unit Tests** - Fast, isolated, test individual functions/methods
- **20% Integration Tests** - Test service interactions and data flow
- **10% E2E Tests** - Test critical user journeys

**Benefits:**

- Fast feedback loop (unit tests run in <2s)
- Reliable (unit tests rarely flaky)
- Maintainable (unit tests easy to update)
- Comprehensive coverage

---

## Testing Tools

### Test Framework: Vitest 3.2.4

**Why Vitest?**

- **Fast:** 10x faster than Jest
- **HMR:** Hot Module Replacement for tests
- **Vite-native:** Works seamlessly with Vite build
- **Coverage:** Built-in coverage with v8
- **UI:** Beautiful test UI

### Test Environment: jsdom

**Why jsdom?**

- Simulates browser environment
- DOM API available in tests
- Lightweight (faster than real browser)

### E2E Framework: Playwright 1.56.1

**Why Playwright?**

- **Cross-browser:** Chrome, Firefox, Safari
- **Mobile:** Test on mobile viewports
- **Reliable:** Auto-waiting, retries
- **Debugging:** Trace viewer, inspector

### Mocking Libraries

- **WebGL Mocking:** Custom WebGL setup for Three.js tests
- **Supabase Mocking:** In-memory mock for database tests
- **HTTP Mocking:** MSW (Mock Service Worker) for API tests

---

## Coverage Goals

| Metric     | Target | Current |
| ---------- | ------ | ------- |
| Statements | 80%    | 77%     |
| Branches   | 80%    | 75%     |
| Functions  | 80%    | 78%     |
| Lines      | 80%    | 77%     |

### Coverage Configuration

```typescript
// vitest.config.ts
export default defineConfig({
  test: {
    coverage: {
      provider: "v8",
      reporter: ["text", "json", "html", "lcov"],
      include: ["src/**/*.ts"],
      exclude: ["node_modules/**", "src/**/*.spec.ts", "src/**/*.test.ts", "src/environments/**", "src/test-setup/**", "src/**/*.types.ts", "src/**/*.config.ts"],
      thresholds: {
        statements: 80,
        branches: 80,
        functions: 80,
        lines: 80,
      },
    },
  },
});
```

---

## Running Tests

### Commands

```bash
# Run all tests
pnpm test

# Run tests in watch mode
pnpm run test:watch

# Run tests with UI
pnpm run test:ui

# Run tests with coverage
pnpm run test:coverage

# Run specific test file
pnpm test src/app/core/services/supabase.service.spec.ts

# Run tests matching pattern
pnpm test --grep "QuizState"

# Run E2E tests
pnpm run e2e

# Run E2E tests in UI mode
pnpm run e2e:ui

# Run E2E tests in headed mode
pnpm run e2e:headed
```

### CI/CD Integration

Tests run automatically on:

- **Every commit** (via git hooks)
- **Every pull request** (via GitHub Actions)
- **Before deployment** (via CI pipeline)

---

**Related:** [Unit & Integration](./unit-integration.md) | [E2E Testing](./e2e.md) | [Best Practices](./best-practices.md)

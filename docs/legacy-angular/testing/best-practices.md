# Testing Best Practices

Best practices, patterns, and solutions to common testing challenges.

---

## Table of Contents

1. [Test Structure](#test-structure)
2. [Test Factories](#test-factories)
3. [Mocking Dependencies](#mocking-dependencies)
4. [Testing Signals](#testing-signals)
5. [Known Challenges](#known-challenges)

---

## Test Structure

### AAA Pattern (Arrange, Act, Assert)

```typescript
it("should calculate average score correctly", async () => {
  // Arrange
  const session1 = createMockSession({ score: 1000 });
  const session2 = createMockSession({ score: 1200 });

  // Act
  await service.saveSession(session1);
  await service.saveSession(session2);
  const stats = await service.getStats();

  // Assert
  expect(stats.averageScore).toBe(1100);
});
```

### Descriptive Test Names

```typescript
// Good - describes behavior
it("should unlock achievement after 10 consecutive correct answers");
it("should sync to cloud when user authenticates");
it("should display error message when network fails");

// Bad - describes implementation
it("should call syncToCloud method");
it("should set isError to true");
```

---

## Test Factories

### Create Reusable Mock Data

```typescript
// test-helpers/factories.ts
export function createMockQuizSession(overrides?: Partial<QuizSession>): QuizSession {
  return {
    id: "mock-id",
    mode: "find-country",
    score: 1000,
    totalQuestions: 10,
    correctAnswers: 8,
    incorrectAnswers: 2,
    bestStreak: 5,
    timeSeconds: 120,
    completed: true,
    results: [],
    ...overrides,
  };
}

export function createMockCountry(overrides?: Partial<Country>): Country {
  return {
    code: "US",
    name: "United States",
    capital: "Washington, D.C.",
    population: 331000000,
    area: 9833520,
    ...overrides,
  };
}

// Usage
const session = createMockQuizSession({ score: 1500 });
const country = createMockCountry({ code: "GB", name: "United Kingdom" });
```

---

## Mocking Dependencies

### Mock Services

```typescript
// Mock Supabase
const mockSupabase = {
  isAuthenticated: vi.fn().mockReturnValue(true),
  uploadSessions: vi.fn().mockResolvedValue(),
  fetchSessions: vi.fn().mockResolvedValue([]),
};

TestBed.configureTestingModule({
  providers: [{ provide: SupabaseService, useValue: mockSupabase }],
});
```

### Mock HTTP Requests

```typescript
import { HttpClientTestingModule, HttpTestingController } from "@angular/common/http/testing";

describe("CountryDataService", () => {
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [CountryDataService],
    });
    httpMock = TestBed.inject(HttpTestingController);
  });

  it("should fetch countries", () => {
    service.getCountries().subscribe((countries) => {
      expect(countries.length).toBe(2);
    });

    const req = httpMock.expectOne("/api/countries");
    req.flush([{ code: "US" }, { code: "GB" }]);
  });
});
```

---

## Testing Signals

### Test Signal Updates

```typescript
it("should update computed value when signal changes", () => {
  const service = new QuizState();

  service.setScore(1000);
  expect(service.displayScore()).toBe("1,000");

  service.setScore(5000);
  expect(service.displayScore()).toBe("5,000");
});
```

### Test Effects

```typescript
it("should trigger effect when signal changes", () => {
  const mockCallback = vi.fn();

  const service = new QuizState();
  effect(() => {
    if (service.score() > 1000) {
      mockCallback();
    }
  });

  service.setScore(500);
  expect(mockCallback).not.toHaveBeenCalled();

  service.setScore(1500);
  expect(mockCallback).toHaveBeenCalled();
});
```

---

## Known Challenges

### Challenge 1: Three.js Testing

**Problem:** Three.js requires WebGL, which isn't available in jsdom

**Solution:** Mock WebGL context

```typescript
// src/test-setup/webgl-setup.ts
class MockWebGLRenderingContext {
  // Mock WebGL methods
  getExtension() {
    return null;
  }
  getParameter() {
    return 0;
  }
  createShader() {
    return {};
  }
  shaderSource() {}
  compileShader() {}
  // Add other required methods...
}

global.WebGLRenderingContext = MockWebGLRenderingContext;
```

### Challenge 2: IndexedDB Testing

**Problem:** jsdom doesn't support IndexedDB

**Solution:** Use fake-indexeddb

```typescript
// vitest.setup.ts
import "fake-indexeddb/auto";
```

### Challenge 3: Timing Issues

**Problem:** Debounced functions don't execute immediately

**Solution:** Use fake timers

```typescript
import { vi } from "vitest";

it("should sync after debounce", async () => {
  vi.useFakeTimers();

  service.requestSync();

  // Fast-forward time
  vi.advanceTimersByTime(5000);

  await vi.runAllTimersAsync();

  expect(service.syncStatus()).toBe("synced");

  vi.useRealTimers();
});
```

### Challenge 4: Zone.js Issues

**Problem:** Angular tests fail with Zone.js errors

**Solution:** Configure TestBed properly

```typescript
beforeEach(async () => {
  await TestBed.configureTestingModule({
    imports: [ComponentUnderTest],
    providers: [provideExperimentalZonelessChangeDetection()],
  }).compileComponents();
});
```

### Challenge 5: Flaky E2E Tests

**Problem:** Tests pass locally but fail in CI

**Solutions:**

1. Add proper waits for elements
2. Use `test.retry(2)` for flaky tests
3. Skip WebGL-dependent tests in CI
4. Increase timeouts for slow operations

```typescript
test.beforeEach(async ({ page }) => {
  await page.goto("/");
  // Wait for Angular app to bootstrap
  await page.waitForSelector("app-root", { timeout: 15000 });
  // Wait for Three.js to initialize
  await page.waitForSelector(".scene-container", { timeout: 10000 });
});
```

---

**Related:** [Testing Strategy](./strategy.md) | [Unit & Integration](./unit-integration.md) | [E2E Testing](./e2e.md)

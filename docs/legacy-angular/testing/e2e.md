# End-to-End Testing

Playwright E2E testing patterns, accessibility tests, and CI integration.

---

## Table of Contents

1. [E2E Test Files](#e2e-test-files)
2. [Example Tests](#example-tests)
3. [Accessibility Testing](#accessibility-testing)
4. [CI Integration](#ci-integration)

---

## E2E Test Files

**Current E2E tests (3 files):**

1. `e2e/globe-interaction.spec.ts` - Globe interaction tests
2. `e2e/quiz-game-flow.spec.ts` - Quiz game flow tests
3. `e2e/authentication-flow.spec.ts` - Authentication flow tests

---

## Example Tests

### Quiz Game E2E Test

```typescript
// e2e/quiz-game-flow.spec.ts
import { test, expect } from "@playwright/test";

test.describe("Quiz Game Flow", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("http://localhost:4200");
  });

  test("should start and complete a quiz game", async ({ page }) => {
    // Open sidebar
    await page.click('[data-testid="sidebar-toggle"]');

    // Click Quiz button
    await page.click('[data-testid="quiz-button"]');

    // Wait for quiz hub to appear
    await expect(page.locator('[data-testid="quiz-hub"]')).toBeVisible();

    // Select mode
    await page.click('[data-testid="mode-find-country"]');

    // Select difficulty
    await page.click('[data-testid="difficulty-easy"]');

    // Start quiz
    await page.click('[data-testid="start-quiz"]');

    // Answer questions
    for (let i = 0; i < 5; i++) {
      // Wait for question to appear
      await expect(page.locator('[data-testid="question-text"]')).toBeVisible();

      // Click on globe (answer)
      await page.click("canvas");

      // Wait for next question or results
      await page.waitForTimeout(500);
    }

    // Check results panel appears
    await expect(page.locator('[data-testid="results-panel"]')).toBeVisible();

    // Verify score displayed
    const score = await page.locator('[data-testid="final-score"]').textContent();
    expect(parseInt(score)).toBeGreaterThan(0);
  });

  test("should track score during game", async ({ page }) => {
    // ... start quiz ...

    // Get initial score
    const initialScore = await page.locator('[data-testid="current-score"]').textContent();
    expect(initialScore).toBe("0");

    // Answer first question correctly
    await page.click('[data-testid="correct-answer"]');

    // Verify score increased
    const newScore = await page.locator('[data-testid="current-score"]').textContent();
    expect(parseInt(newScore)).toBeGreaterThan(0);
  });
});
```

### Globe Interaction Tests

```typescript
// e2e/globe-interaction.spec.ts
import { test, expect } from "@playwright/test";

test.describe("Globe Interaction @slow", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await page.waitForSelector("app-root", { timeout: 15000 });
    await page.waitForSelector(".scene-container", { timeout: 10000 });
  });

  test("should select country on click", async ({ page }) => {
    // Click on globe canvas
    const canvas = page.locator("canvas").first();
    await canvas.click({ position: { x: 300, y: 300 } });

    // Verify country tooltip appears
    await expect(page.locator('[data-testid="country-tooltip"]')).toBeVisible({
      timeout: 5000,
    });
  });

  test("should show country details on hover", async ({ page }) => {
    const canvas = page.locator("canvas").first();

    // Hover over globe
    await canvas.hover({ position: { x: 300, y: 300 } });

    // Verify hover tooltip
    await expect(page.locator(".hover-tooltip")).toBeVisible({ timeout: 3000 });
  });
});
```

---

## Accessibility Testing

### axe-playwright Integration

```typescript
// e2e/accessibility.spec.ts
import { test, expect } from "@playwright/test";
import { injectAxe, checkA11y } from "axe-playwright";

test.describe("Accessibility @a11y", () => {
  test("should not have accessibility violations", async ({ page }) => {
    await page.goto("http://localhost:4200");
    await injectAxe(page);

    // Check for violations
    await checkA11y(page, null, {
      detailedReport: true,
      detailedReportOptions: {
        html: true,
      },
    });
  });

  test("should be keyboard navigable", async ({ page }) => {
    await page.goto("http://localhost:4200");

    // Tab through interactive elements
    await page.keyboard.press("Tab");
    await page.keyboard.press("Tab");
    await page.keyboard.press("Tab");

    // Verify focus is visible
    const focusedElement = await page.evaluate(() => document.activeElement?.tagName);
    expect(["BUTTON", "A", "INPUT"]).toContain(focusedElement);
  });

  test("should have proper ARIA labels", async ({ page }) => {
    await page.goto("/");
    await page.waitForSelector("app-root");

    // Check canvas has accessible name
    const canvas = page.locator("canvas").first();
    const ariaLabel = await canvas.getAttribute("aria-label");
    expect(ariaLabel).toBeTruthy();

    // Check navigation has proper role
    const nav = page.locator("nav.glass-card").first();
    await expect(nav).toBeVisible();
  });
});
```

### WCAG 2.1 AA Compliance

**Current status:**

- Color contrast: Passing
- Focus indicators: Passing
- ARIA landmarks: Passing
- Keyboard navigation: Passing

---

## CI Integration

### Fast CI Tests (Daily)

```yaml
# .github/workflows/ci.yml
- name: Run E2E tests (smoke + fast tests only)
  timeout-minutes: 15
  run: pnpm exec playwright test --project=chromium --grep-invert "@slow|@a11y"
```

### Nightly Comprehensive Tests

```yaml
# .github/workflows/nightly.yml
name: Nightly E2E Tests

on:
  schedule:
    - cron: "0 2 * * *" # 2:00 AM UTC daily

jobs:
  accessibility:
    runs-on: ubuntu-latest
    steps:
      - name: Run accessibility tests
        run: pnpm exec playwright test --grep "@a11y"

  full-e2e:
    strategy:
      matrix:
        browser: [chromium, firefox, webkit]
    steps:
      - name: Run all E2E tests
        run: pnpm exec playwright test --project=${{ matrix.browser }}
```

### Test Tagging Convention

```typescript
// Fast tests (run in CI)
test.describe("Feature Name", () => {
  test("should work", async ({ page }) => {
    // ...
  });
});

// Slow tests (run nightly)
test.describe("Globe Component @slow", () => {
  test("should render complex scene", async ({ page }) => {
    // ...
  });
});

// Accessibility tests (run nightly)
test.describe("Accessibility @a11y", () => {
  test("should meet WCAG standards", async ({ page }) => {
    // ...
  });
});
```

---

## WebGL Handling in CI

### Skip WebGL-dependent tests

```typescript
test("canvas has accessibility attributes", async ({ page }) => {
  const canvas = page.locator("canvas").first();

  // Skip if canvas doesn't exist (WebGL not available in CI headless)
  const canvasCount = await canvas.count();
  if (canvasCount === 0) {
    test.skip();
    return;
  }

  // Test canvas attributes
  const ariaLabel = await canvas.getAttribute("aria-label");
  expect(ariaLabel).toBeTruthy();
});
```

### Handle WebGL console errors

```typescript
test("no critical console errors", async ({ page }) => {
  const criticalErrors: string[] = [];

  page.on("console", (msg) => {
    const text = msg.text();
    // Only capture Uncaught/FATAL, exclude WebGL errors
    if (text.includes("Uncaught") || text.includes("FATAL")) {
      if (!text.includes("WebGL is not supported")) {
        criticalErrors.push(text);
      }
    }
  });

  await page.goto("/");
  expect(criticalErrors).toHaveLength(0);
});
```

---

**Related:** [Testing Strategy](./strategy.md) | [Unit & Integration](./unit-integration.md) | [Best Practices](./best-practices.md)

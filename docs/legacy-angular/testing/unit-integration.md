# Unit & Integration Testing

Service, utility, and component testing patterns for the 3D Global Dashboard.

---

## Table of Contents

1. [Unit Testing](#unit-testing)
2. [Component Testing](#component-testing)
3. [Integration Testing](#integration-testing)

---

## Unit Testing

### Service Tests

**Example: UserStatsService**

```typescript
// src/app/core/services/user-stats.service.spec.ts
import { describe, it, expect, beforeEach, vi } from "vitest";
import { TestBed } from "@angular/core/testing";
import { UserStatsService } from "./user-stats.service";

describe("UserStatsService", () => {
  let service: UserStatsService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [UserStatsService],
    });
    service = TestBed.inject(UserStatsService);
  });

  it("should create", () => {
    expect(service).toBeTruthy();
  });

  it("should initialize with zero stats", async () => {
    const stats = await service.getStats();
    expect(stats).toBeNull(); // No stats initially
  });

  it("should save session and update stats", async () => {
    const session: QuizSession = {
      id: "test-1",
      mode: "find-country",
      score: 1200,
      totalQuestions: 10,
      correctAnswers: 9,
      incorrectAnswers: 1,
      bestStreak: 7,
      timeSeconds: 120,
      completed: true,
      results: [],
    };

    await service.saveSession(session);

    const stats = await service.getStats();
    expect(stats).toMatchObject({
      totalGames: 1,
      averageScore: 1200,
      bestScore: 1200,
      bestStreak: 7,
    });
  });

  it("should track stats by mode", async () => {
    await service.saveSession({ ...session, mode: "find-country", score: 1000 });
    await service.saveSession({ ...session, mode: "capital-match", score: 1200 });

    const stats = await service.getStats();
    expect(stats.gamesByMode).toMatchObject({
      "find-country": { gamesPlayed: 1, averageScore: 1000 },
      "capital-match": { gamesPlayed: 1, averageScore: 1200 },
    });
  });
});
```

### Utility Function Tests

**Example: GeoJSON Utils**

```typescript
// src/lib/utils/geojson.utils.test.ts
import { describe, it, expect } from "vitest";
import { latLonToVector3, geojsonToMesh } from "./geojson.utils";
import * as THREE from "three";

describe("geojson.utils", () => {
  describe("latLonToVector3", () => {
    it("should convert latitude/longitude to 3D coordinates", () => {
      const result = latLonToVector3(0, 0, 1);

      expect(result).toBeInstanceOf(THREE.Vector3);
      expect(result.x).toBeCloseTo(1);
      expect(result.y).toBeCloseTo(0);
      expect(result.z).toBeCloseTo(0);
    });

    it("should handle North Pole", () => {
      const result = latLonToVector3(90, 0, 1);

      expect(result.y).toBeCloseTo(1);
      expect(result.x).toBeCloseTo(0);
      expect(result.z).toBeCloseTo(0);
    });
  });

  describe("geojsonToMesh", () => {
    it("should convert valid GeoJSON to Three.js mesh", () => {
      const geojson = {
        type: "Polygon",
        coordinates: [
          [
            [0, 0],
            [1, 0],
            [1, 1],
            [0, 1],
            [0, 0],
          ],
        ],
      };

      const mesh = geojsonToMesh(geojson, { color: 0x00ff00 });

      expect(mesh).toBeInstanceOf(THREE.Mesh);
      expect(mesh.geometry).toBeInstanceOf(THREE.BufferGeometry);
    });
  });
});
```

---

## Component Testing

### Standalone Component Tests

**Example: LoadingComponent**

```typescript
// src/app/shared/components/loading/loading.component.spec.ts
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { LoadingComponent } from "./loading.component";

describe("LoadingComponent", () => {
  let component: LoadingComponent;
  let fixture: ComponentFixture<LoadingComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [LoadingComponent], // Standalone component
    }).compileComponents();

    fixture = TestBed.createComponent(LoadingComponent);
    component = fixture.componentInstance;
  });

  it("should create", () => {
    expect(component).toBeTruthy();
  });

  it("should display loading spinner", () => {
    fixture.detectChanges();
    const spinner = fixture.nativeElement.querySelector(".spinner");
    expect(spinner).toBeTruthy();
  });

  it("should display custom message", () => {
    component.message = "Loading data...";
    fixture.detectChanges();

    const message = fixture.nativeElement.querySelector(".message");
    expect(message.textContent).toBe("Loading data...");
  });

  it("should hide spinner when not loading", () => {
    component.isLoading = false;
    fixture.detectChanges();

    const spinner = fixture.nativeElement.querySelector(".spinner");
    expect(spinner).toBeNull();
  });
});
```

### Component with Services

**Example: QuizHudComponent**

```typescript
// src/app/features/quiz/components/quiz-hud/quiz-hud.spec.ts
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { QuizHudComponent } from "./quiz-hud";
import { QuizState } from "../../quiz-state";

describe("QuizHudComponent", () => {
  let component: QuizHudComponent;
  let fixture: ComponentFixture<QuizHudComponent>;
  let quizState: QuizState;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [QuizHudComponent],
      providers: [QuizState],
    }).compileComponents();

    fixture = TestBed.createComponent(QuizHudComponent);
    component = fixture.componentInstance;
    quizState = TestBed.inject(QuizState);
  });

  it("should display current score", () => {
    quizState.setScore(1200);
    fixture.detectChanges();

    const scoreElement = fixture.nativeElement.querySelector(".score");
    expect(scoreElement.textContent).toContain("1200");
  });

  it("should highlight streak when >= 5", () => {
    quizState.setStreak(5);
    fixture.detectChanges();

    const streakElement = fixture.nativeElement.querySelector(".streak");
    expect(streakElement.classList.contains("highlighted")).toBe(true);
  });
});
```

---

## Integration Testing

### Service Integration Tests

**Example: CloudSyncService Integration**

```typescript
// src/app/core/services/cloud-sync.service.integration.spec.ts
import { describe, it, expect, beforeEach, vi } from "vitest";
import { TestBed } from "@angular/core/testing";
import { CloudSyncService } from "./cloud-sync.service";
import { SupabaseService } from "./supabase.service";
import { UserStatsService } from "./user-stats.service";

describe("CloudSyncService Integration", () => {
  let cloudSync: CloudSyncService;
  let supabase: SupabaseService;
  let userStats: UserStatsService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [CloudSyncService, SupabaseService, UserStatsService],
    });

    cloudSync = TestBed.inject(CloudSyncService);
    supabase = TestBed.inject(SupabaseService);
    userStats = TestBed.inject(UserStatsService);
  });

  it("should sync data when user authenticates", async () => {
    // Mock authentication
    vi.spyOn(supabase, "isAuthenticated").mockReturnValue(true);
    vi.spyOn(supabase, "uploadSessions").mockResolvedValue();

    // Create local data
    await userStats.saveSession({
      id: "test-1",
      mode: "find-country",
      score: 1200,
      totalQuestions: 10,
      correctAnswers: 9,
    });

    // Trigger sync
    await cloudSync.syncToCloud();

    // Verify upload was called
    expect(supabase.uploadSessions).toHaveBeenCalled();
    expect(cloudSync.syncStatus()).toBe("synced");
  });

  it("should merge local and remote data", async () => {
    // Setup local data
    await userStats.saveSession({ id: "local-1", score: 1000 });

    // Setup remote data
    const remoteData = [
      { id: "remote-1", score: 1200 },
      { id: "remote-2", score: 800 },
    ];
    vi.spyOn(supabase, "fetchSessions").mockResolvedValue(remoteData);

    // Sync from cloud
    await cloudSync.syncFromCloud();

    // Verify merged data
    const sessions = await userStats.getAllSessions();
    expect(sessions.length).toBe(3); // 1 local + 2 remote
  });
});
```

### Quiz Flow Integration

**Example: Quiz Flow Integration Test**

```typescript
// src/app/features/quiz/integration/quiz-flow-integration.spec.ts
describe("Quiz Flow Integration", () => {
  let quizState: QuizState;
  let questionGenerator: QuestionGeneratorService;
  let userStats: UserStatsService;
  let achievements: AchievementsService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [QuizState, QuestionGeneratorService, UserStatsService, AchievementsService],
    });

    quizState = TestBed.inject(QuizState);
    questionGenerator = TestBed.inject(QuestionGeneratorService);
    userStats = TestBed.inject(UserStatsService);
    achievements = TestBed.inject(AchievementsService);
  });

  it("should complete full quiz flow", async () => {
    // Start quiz
    const questions = questionGenerator.generateQuestions("find-country", "easy", 5);
    quizState.startQuiz("find-country", questions);

    expect(quizState.isPlaying()).toBe(true);
    expect(quizState.questions().length).toBe(5);

    // Answer questions
    for (let i = 0; i < 5; i++) {
      const question = quizState.getCurrentQuestion();
      quizState.answerQuestion(question.id, question.correctAnswer);
    }

    // Complete quiz
    const session = await quizState.completeQuiz();

    expect(quizState.isPlaying()).toBe(false);
    expect(session.completed).toBe(true);
    expect(session.correctAnswers).toBe(5);

    // Verify stats updated
    const stats = await userStats.getStats();
    expect(stats.totalGames).toBe(1);

    // Verify achievement progress
    const firstSteps = achievements.getAchievement("FIRST_STEPS");
    expect(firstSteps.progress).toBe(1);
  });
});
```

---

**Related:** [Testing Strategy](./strategy.md) | [E2E Testing](./e2e.md) | [Best Practices](./best-practices.md)

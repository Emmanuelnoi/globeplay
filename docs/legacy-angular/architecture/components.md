# Components - 3D Global Dashboard

Complete reference for all components in the application.

---

## Component Overview

**Total Components:** ~47

- Page Components: 1
- Feature Components: ~30
- Layout Components: 4
- Shared Components: 7

---

## Page Components

### GlobeComponent

**File:** `src/app/pages/globe/globe.ts`
**Lines of Code:** 684 LOC

**Purpose:** Main 3D globe page with Three.js rendering

**Inputs:** None (page-level component)

**Key Features:**

- Lazy-loaded for performance
- Coordinates 9 globe services
- Manages Three.js lifecycle
- Handles quiz/migration mode integration

---

## Feature Components

### Quiz Feature

#### GameHubComponent

**File:** `src/app/features/quiz/components/game-hub/game-hub.ts`

**Purpose:** Main quiz game interface

**Key Features:**

- Mode selection (5 modes)
- Difficulty selection (3 levels)
- Question count configuration
- Game state management

#### QuizHudComponent

**Purpose:** Heads-up display during quiz

**Displays:**

- Current score
- Current streak
- Question progress (e.g., "3/10")
- Timer

#### ResultsPanelComponent

**Purpose:** Post-game results and analytics

**Displays:**

- Final score
- Accuracy percentage
- Best streak
- Time taken
- Per-question breakdown

#### StatsPanelComponent

**Purpose:** Historical statistics

**Displays:**

- Total games played
- Average score
- Best score
- Stats by mode
- Performance charts

### Bird Migration Feature (9 components)

#### MigrationHubComponent

**Purpose:** Main migration visualization UI

**Key Features:**

- Species search
- Migration path loading
- Visualization style selector
- Timeline scrubber
- Guided tours

#### SpeciesSearchComponent

**Purpose:** Search for bird species

**Features:**

- Real-time search across 241 species
- Autocomplete suggestions
- Recent searches

#### TimelineScrubberComponent

**Purpose:** Migration timeline navigation

**Features:**

- Play/pause controls
- Speed control (0.5x - 2x)
- Seek bar
- Season filtering

#### PlaybackControlsComponent

**Purpose:** Animation playback controls

**Controls:**

- Play/Pause
- Stop
- Speed adjustment
- Loop toggle

### Gamification Features

#### AchievementsGalleryComponent

**Purpose:** Achievement gallery UI

**Features:**

- Grid display of 14 achievements
- Progress bars
- Unlock timestamps
- Category filtering

#### LeaderboardComponent

**Purpose:** Rankings display

**Features:**

- Global/Weekly/Monthly tabs
- Mode-specific leaderboards
- Current user rank highlight
- Top 100 display

#### UserProfileComponent

**Purpose:** User profile card

**Displays:**

- Display name
- Avatar
- Total games
- Total discoveries
- Achievements unlocked
- Global rank

---

## Layout Components

### SidebarComponent

**File:** `src/app/layout/component/sidebar/sidebar.ts`

**Purpose:** Main navigation sidebar

**Navigation Items:**

- Quiz (opens GameHubComponent)
- Bird Migration (opens MigrationHubComponent)
- Achievements (opens AchievementsGalleryComponent)
- Leaderboard (opens LeaderboardComponent)
- Profile (opens UserProfileComponent)

### CountrySearchComponent

**Purpose:** Real-time country search

**Features:**

- Search 241 countries
- Keyboard navigation (↑↓ Enter)
- Result highlighting on globe
- Recent searches

### CountryTooltipComponent

**Purpose:** Hover tooltip with country data

**Displays:**

- Country name + flag
- Population
- GDP per capita
- Life expectancy
- HDI
- Happiness score

### ComparisonCardComponent

**Purpose:** Side-by-side country comparison

**Features:**

- Compare up to 5 countries
- Add via double-click or search
- Remove individual countries
- Scrollable table

---

## Shared Components

### AchievementNotificationComponent

**Purpose:** Toast notification for achievement unlocks

**Features:**

- Auto-dismiss after 5 seconds
- Achievement icon + name
- Progress display

### SignInModalComponent

**Purpose:** Authentication sign-in modal

**Features:**

- Email/password sign-in
- Google OAuth
- Password reset link
- Switch to sign-up

### SignUpPromptModalComponent

**Purpose:** User registration prompt

**Features:**

- 3-step flow (Prompt → Sign Up → Migrating)
- Stats preview
- Benefits list
- Email/password or Google OAuth

### LoadingComponent

**Purpose:** Loading spinner

**Inputs:**

```typescript
@Input() message?: string;
@Input() isLoading = true;
```

### ErrorBoundaryComponent

**Purpose:** Error boundary wrapper

**Features:**

- Catches component errors
- Displays user-friendly error message
- Logs to error service

---

## Component Communication Patterns

### Parent → Child (Input)

```typescript
@Component({
  template: '<app-loading [message]="loadingMessage()" />',
})
export class ParentComponent {
  readonly loadingMessage = signal("Loading data...");
}
```

### Child → Parent (Output)

```typescript
@Component({
  template: '<app-modal (close)="onClose()" />',
})
export class ParentComponent {
  onClose() {
    console.log("Modal closed");
  }
}
```

### Via Service (Shared State)

```typescript
export class ComponentA {
  private readonly quizState = inject(QuizState);

  startQuiz() {
    this.quizState.start();
  }
}

export class ComponentB {
  private readonly quizState = inject(QuizState);

  readonly score = this.quizState.score; // Signal
}
```

---

**Next:** [Performance](./PERFORMANCE.md) | [Services](./SERVICES.md) | [Back to Index](./README.md)

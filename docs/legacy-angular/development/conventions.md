# Code Conventions

TypeScript, Angular, and Git conventions for the 3D Global Dashboard.

---

## Table of Contents

1. [TypeScript Style](#typescript-style)
2. [Angular Component Style](#angular-component-style)
3. [File Naming](#file-naming)
4. [Git Workflow](#git-workflow)
5. [Pull Request Process](#pull-request-process)

---

## TypeScript Style

### DO

```typescript
// Use explicit types
function calculateScore(points: number, bonus: number): number {
  return points + bonus;
}

// Use const for immutability
const maxScore = 1000;

// Use meaningful variable names
const userScore = 850;

// Use type inference when obvious
const isComplete = true; // TypeScript knows it's boolean
```

### DON'T

```typescript
// No 'any' types
function calculateScore(points: any): any {}

// No var
var score = 0;

// No unclear names
const x = 850;

// No unnecessary type annotations
const isComplete: boolean = true; // Redundant
```

---

## Angular Component Style

### DO

```typescript
@Component({
  selector: "app-quiz-hud",
  standalone: true,
  imports: [CommonModule],
  templateUrl: "./quiz-hud.html",
  styleUrls: ["./quiz-hud.scss"],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class QuizHudComponent {
  // Use signals for state
  readonly score = signal(0);
  readonly streak = signal(0);

  // Use computed for derived values
  readonly displayScore = computed(() => this.score().toLocaleString());

  // Use inject() for dependencies
  private readonly quizState = inject(QuizState);

  // Public methods
  resetGame(): void {
    this.score.set(0);
    this.streak.set(0);
  }
}
```

### DON'T

```typescript
@Component({
  selector: "QuizHud", // Use kebab-case
  standalone: false, // Always use standalone
})
export class QuizHudComponent {
  // Don't use public properties for internal state
  public score = 0;

  // Don't use constructor for dependencies (use inject())
  constructor(private quizState: QuizState) {}
}
```

---

## File Naming

### DO

```
quiz-hud.component.ts
supabase.service.ts
country-data.types.ts
geojson.utils.ts
```

### DON'T

```
QuizHud.ts
supabase_service.ts
CountryDataTypes.ts
geojsonUtils.ts
```

---

## Git Workflow

### Branch Naming

```
feature/[description]    # New features
fix/[description]        # Bug fixes
refactor/[description]   # Code refactoring
docs/[description]       # Documentation
test/[description]       # Test improvements
chore/[description]      # Maintenance tasks
```

**Examples:**

```bash
git checkout -b feature/add-dark-mode
git checkout -b fix/country-selection-bug
git checkout -b refactor/globe-service-cleanup
git checkout -b docs/update-readme
```

### Commit Message Format

**Format:**

```
<type>(<scope>): <subject>

<body>

<footer>
```

**Types:**

- `feat` - New feature
- `fix` - Bug fix
- `docs` - Documentation
- `style` - Code formatting
- `refactor` - Code restructuring
- `perf` - Performance improvement
- `test` - Test additions/changes
- `chore` - Maintenance

**Examples:**

```bash
git commit -m "feat(quiz): add facts-guess game mode with 12 question types"
git commit -m "fix(globe): resolve z-fighting issue on country selection"
git commit -m "docs: update installation instructions in README"
git commit -m "refactor(services): simplify cloud sync logic"
git commit -m "perf(globe): optimize raycasting with spatial indexing"
```

---

## Pull Request Process

### Before Creating PR

**Checklist:**

- [ ] All tests pass (`pnpm test`)
- [ ] No linting errors (`pnpm run lint`)
- [ ] Code is formatted (`pnpm run format`)
- [ ] TypeScript compiles (`pnpm run typecheck`)
- [ ] Manually tested in browser
- [ ] New features have tests
- [ ] Documentation updated

### PR Template

```markdown
## Description

Brief description of changes

## Type of Change

- [ ] Bug fix
- [ ] New feature
- [ ] Breaking change
- [ ] Documentation update

## Testing

- [ ] Unit tests added/updated
- [ ] Manual testing completed
- [ ] E2E tests added (if applicable)

## Screenshots (if applicable)

Add screenshots for UI changes

## Checklist

- [ ] Code follows style guidelines
- [ ] Self-review completed
- [ ] Tests pass locally
- [ ] Documentation updated
```

### Review Process

1. **Automated Checks** - CI runs tests, linting, type checking
2. **Code Review** - Reviewer checks code quality
3. **Approval** - At least 1 approval required
4. **Merge** - Squash and merge to main

---

**Related:** [Setup](./setup.md) | [Workflow](./workflow.md)

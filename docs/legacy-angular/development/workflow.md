# Development Workflow

Daily development cycle, commands, and debugging tips.

---

## Table of Contents

1. [Daily Workflow](#daily-workflow)
2. [Essential Commands](#essential-commands)
3. [Debugging Tips](#debugging-tips)
4. [Development Tools](#development-tools)

---

## Daily Workflow

### Development Cycle

```mermaid
graph LR
    A[Pull latest changes] --> B[Create feature branch]
    B --> C[Write code]
    C --> D[Run tests]
    D --> E{Tests pass?}
    E -->|No| C
    E -->|Yes| F[Lint & Format]
    F --> G[Commit changes]
    G --> H[Push to GitHub]
    H --> I[Create Pull Request]
```

### Step-by-Step

**1. Pull Latest Changes**

```bash
git checkout main
git pull origin main
```

**2. Create Feature Branch**

```bash
git checkout -b feature/your-feature-name

# Or for bug fixes
git checkout -b fix/bug-description
```

**3. Make Changes**

```bash
# Edit files
code src/app/features/quiz/quiz-state.ts

# See changes in browser (hot reload)
# Navigate to http://localhost:4200
```

**4. Run Tests**

```bash
# Run all tests
pnpm test

# Run specific test file
pnpm test src/app/core/services/supabase.service.spec.ts

# Run tests in watch mode
pnpm run test:watch
```

**5. Lint & Format**

```bash
# Check linting
pnpm run lint

# Fix linting errors
pnpm run lint:fix

# Format code
pnpm run format

# Check formatting
pnpm run format:check
```

**6. Commit Changes**

```bash
# Stage changes
git add .

# Commit with conventional commit message
git commit -m "feat(quiz): add facts-guess game mode"
```

**7. Push to GitHub**

```bash
git push origin feature/your-feature-name
```

---

## Essential Commands

### Development

```bash
pnpm start              # Start dev server
pnpm build              # Production build
pnpm test               # Run tests
pnpm run lint           # Lint code
pnpm run format         # Format code
pnpm run typecheck      # TypeScript check
```

### Testing

```bash
pnpm test               # Run all tests
pnpm run test:watch     # Watch mode
pnpm run test:ui        # Vitest UI
pnpm run test:coverage  # With coverage
pnpm run e2e            # E2E tests
pnpm run e2e:ui         # E2E with UI
```

### Git

```bash
git status              # Check status
git add .               # Stage all changes
git commit -m "..."     # Commit changes
git push                # Push to remote
git pull                # Pull latest changes
```

### Supabase (if using CLI)

```bash
supabase start          # Start local instance
supabase db push        # Push migrations
supabase db reset       # Reset database
```

---

## Debugging Tips

### Browser Console Helpers

The app exposes global debugging functions:

```javascript
// Get services
const { supabase, cloudSync, userStats, achievements } = getServices();

// Check auth status
checkAuthStatus();

// Test cloud sync
await testCloudSync();

// Clear all local data
await clearLocalData();

// Run full diagnostics
await runFullDiagnostics();

// Inspect signals
console.log("Total games:", userStats.totalGames());
console.log("Achievements:", achievements.getAllAchievements());
```

### VS Code Debugging

**Launch configuration** (`.vscode/launch.json`):

```json
{
  "version": "0.2.0",
  "configurations": [
    {
      "type": "chrome",
      "request": "launch",
      "name": "Debug Angular",
      "url": "http://localhost:4200",
      "webRoot": "${workspaceFolder}",
      "sourceMaps": true
    }
  ]
}
```

**Usage:**

1. Set breakpoints in VS Code
2. Press F5 or Run → Start Debugging
3. Interact with app in Chrome
4. Debugger pauses at breakpoints

### Three.js Debugging

```typescript
// Enable Three.js debug mode
const scene = new THREE.Scene();
scene.add(new THREE.AxesHelper(5)); // Show axes

// Log mesh info
console.log("Mesh vertices:", mesh.geometry.getAttribute("position").count);
console.log("Mesh triangles:", mesh.geometry.index.count / 3);

// Visual bounding box
const box = new THREE.BoxHelper(mesh, 0xff0000);
scene.add(box);
```

---

## Development Tools

### Recommended VS Code Extensions

```json
// .vscode/extensions.json
{
  "recommendations": [
    "angular.ng-template", // Angular Language Service
    "dbaeumer.vscode-eslint", // ESLint
    "esbenp.prettier-vscode", // Prettier
    "bradlc.vscode-tailwindcss", // Tailwind CSS IntelliSense
    "pmneo.tsimporter", // TypeScript Auto Import
    "usernamehw.errorlens", // Inline error display
    "stkb.rewrap" // Comment wrapping
  ]
}
```

### Recommended Chrome Extensions

- **Angular DevTools** - Component inspector
- **Redux DevTools** - State debugging (if using RxJS)
- **React Developer Tools** - For Supabase dashboard

---

## File Locations

```
src/app/
├── core/services/      # Core services
├── features/           # Feature modules
├── layout/component/   # Layout components
├── pages/              # Page components
└── shared/components/  # Shared components

src/lib/
├── utils/              # Utility functions
└── ui/                 # UI components

src/environments/
├── environment.ts      # Dev config
└── environment.prod.ts # Prod config (generated)
```

### Port Numbers

- `4200` - Angular dev server
- `54321` - Supabase local API (if using Supabase CLI)
- `54323` - Supabase Studio UI (if using Supabase CLI)

---

**Related:** [Setup](./setup.md) | [Conventions](./conventions.md)

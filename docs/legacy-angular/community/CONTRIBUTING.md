# Contributing to 3D Global Dashboard

Thank you for your interest in contributing to the 3D Global Dashboard! This document provides guidelines and instructions for contributing to the project.

---

## Table of Contents

- [Code of Conduct](#code-of-conduct)
- [Getting Started](#getting-started)
- [Development Setup](#development-setup)
- [Development Workflow](#development-workflow)
- [Code Style Guidelines](#code-style-guidelines)
- [Testing Requirements](#testing-requirements)
- [Commit Message Guidelines](#commit-message-guidelines)
- [Pull Request Process](#pull-request-process)
- [Project Structure](#project-structure)

---

## Code of Conduct

This project adheres to a code of conduct that we expect all contributors to follow. Please be respectful, inclusive, and constructive in all interactions.

---

## Getting Started

### Prerequisites

Before contributing, ensure you have:

- **Node.js**: Version 20.0.0 or higher (specified in `.nvmrc`)
- **pnpm**: Version 9.0.0 or higher (package manager)
- **Git**: Latest version recommended

### Installation

```bash
# Clone the repository
git clone https://github.com/yourusername/3d-global-dashboard.git
cd 3d-global-dashboard

# Install pnpm globally (if not already installed)
npm install -g pnpm

# Install dependencies
pnpm install

# Start development server
pnpm start

# Open browser to http://localhost:4200
```

---

## Development Setup

### Environment Configuration

1. The project uses environment files in `src/environments/`:
   - `environment.ts` - Development configuration
   - `environment.prod.ts` - Production configuration

2. No `.env` file is required for local development

3. For production deployment, set these environment variables in Netlify:
   - `SENTRY_DSN` - Error tracking (optional)
   - `GA_TRACKING_ID` - Google Analytics (optional)

### VS Code Setup (Recommended)

Install recommended extensions:

- Angular Language Service
- ESLint
- Prettier
- EditorConfig

---

## Development Workflow

### Branch Strategy

1. **Main Branch** (`main`):
   - Production-ready code only
   - All commits must pass CI/CD checks
   - Protected branch requiring PR reviews

2. **Feature Branches**:
   - Create from `main` for new features
   - Naming: `feature/description` (e.g., `feature/add-climate-data`)

3. **Bug Fix Branches**:
   - Create from `main` for bug fixes
   - Naming: `fix/description` (e.g., `fix/country-selection-error`)

### Making Changes

1. **Create a branch**:

   ```bash
   git checkout -b feature/your-feature-name
   ```

2. **Make your changes**:
   - Write code following our style guidelines
   - Add tests for new functionality
   - Update documentation as needed

3. **Test your changes**:

   ```bash
   pnpm run lint        # Check code style
   pnpm run typecheck   # Check TypeScript errors
   pnpm test            # Run unit tests
   pnpm run build       # Verify production build
   ```

4. **Commit your changes**:

   ```bash
   git add .
   git commit -m "feat: add new feature"
   ```

5. **Push and create PR**:
   ```bash
   git push origin feature/your-feature-name
   ```

---

## Code Style Guidelines

### TypeScript

- **Use strict TypeScript**: No `any` types allowed
- **Explicit return types**: All functions must have return type annotations
- **No unused variables**: Use `_` prefix for intentionally unused parameters
- **Prefer const**: Use `const` over `let` when possible

#### Good Example:

```typescript
function calculateScore(points: number, timeBonus: number): number {
  return points + timeBonus;
}
```

#### Bad Example:

```typescript
function calculateScore(points, timeBonus) {
  // ❌ No types
  return points + timeBonus;
}
```

### Angular

- **Use standalone components**: All new components should be standalone
- **Use signals**: Prefer Angular signals over traditional reactive patterns
- **Component naming**: Use descriptive, feature-based names
- **File naming**: `kebab-case.component.ts`, `kebab-case.service.ts`

### HTML Templates

- **Use semantic HTML**: Prefer `<button>` over `<div>` with click handlers
- **Accessibility first**: Always include ARIA labels and roles
- **No inline styles**: Use CSS classes or Angular bindings

### CSS/SCSS

- **Mobile-first**: Write styles for mobile, then add desktop overrides
- **Use CSS custom properties**: For theme colors and spacing
- **BEM-like naming**: Use descriptive class names
- **No global styles**: Scope all styles to components

### File Organization

```
src/
├── app/
│   ├── core/           # Core services (singleton)
│   ├── features/       # Feature modules
│   │   ├── quiz/
│   │   ├── bird-migration/
│   │   └── comparison/
│   ├── shared/         # Shared components
│   └── pages/          # Page components
├── lib/                # Utility functions
└── assets/            # Static assets
```

---

## Testing Requirements

### Test Coverage

- **Minimum coverage**: 80% for statements, branches, functions, and lines
- **Critical paths**: Must have 100% coverage
- **New features**: Must include tests

### Writing Tests

```typescript
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { MyComponent } from "./my.component";

describe("MyComponent", () => {
  let component: MyComponent;
  let fixture: ComponentFixture<MyComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MyComponent], // Standalone component
    }).compileComponents();

    fixture = TestBed.createComponent(MyComponent);
    component = fixture.componentInstance;
  });

  it("should create", () => {
    expect(component).toBeTruthy();
  });

  it("should display correct title", () => {
    component.title = "Test Title";
    fixture.detectChanges();

    const title = fixture.nativeElement.querySelector("h1");
    expect(title.textContent).toBe("Test Title");
  });
});
```

### Running Tests

```bash
# Run all tests
pnpm test

# Run tests in watch mode
pnpm run test:watch

# Run tests with coverage
pnpm run test:coverage

# Run tests with UI
pnpm run test:ui

# Run E2E tests
pnpm run e2e
```

---

## Commit Message Guidelines

We follow [Conventional Commits](https://www.conventionalcommits.org/) specification:

### Format

```
<type>(<scope>): <subject>

<body>

<footer>
```

### Types

- **feat**: New feature
- **fix**: Bug fix
- **docs**: Documentation changes
- **style**: Code style changes (formatting, no logic change)
- **refactor**: Code refactoring
- **perf**: Performance improvements
- **test**: Adding or updating tests
- **chore**: Maintenance tasks

### Examples

```bash
# Feature
git commit -m "feat(quiz): add facts guess game mode with 12 question types"

# Bug fix
git commit -m "fix(globe): resolve country selection z-fighting issue"

# Documentation
git commit -m "docs: update README with deployment instructions"

# Breaking change
git commit -m "feat(api)!: change country data API response format

BREAKING CHANGE: Country API now returns camelCase properties instead of snake_case"
```

### Rules

1. Use imperative mood: "add feature" not "added feature"
2. Don't capitalize first letter
3. No period at the end
4. Keep subject line under 72 characters
5. Include scope when possible
6. Reference issues in footer: `Fixes #123`

---

## Pull Request Process

### Before Submitting

1. ✅ All tests pass locally
2. ✅ Code follows style guidelines
3. ✅ No linting errors
4. ✅ TypeScript compiles without errors
5. ✅ New tests added for new features
6. ✅ Documentation updated
7. ✅ Commit messages follow conventions

### PR Template

When creating a PR, include:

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
- [ ] E2E tests added/updated
- [ ] Manual testing completed

## Screenshots (if applicable)

Add screenshots for UI changes

## Checklist

- [ ] Code follows style guidelines
- [ ] Self-review completed
- [ ] Tests pass locally
- [ ] Documentation updated
```

### Review Process

1. **Automated Checks**: CI/CD pipeline must pass
   - Linting
   - Type checking
   - Unit tests
   - Build verification

2. **Code Review**: At least one approval required
   - Reviewer checks code quality
   - Reviewer verifies tests
   - Reviewer tests functionality

3. **Merge**: Squash and merge to main branch

---

## Project Structure

### Key Directories

```
3d-global-dashboard/
├── .github/              # GitHub Actions workflows
├── public/              # Static assets (TopoJSON data)
├── src/
│   ├── app/
│   │   ├── core/        # Singleton services
│   │   │   ├── services/
│   │   │   └── types/
│   │   ├── features/    # Feature modules
│   │   │   ├── quiz/
│   │   │   ├── bird-migration/
│   │   │   └── comparison/
│   │   ├── shared/      # Shared components
│   │   ├── layout/      # Layout components
│   │   └── pages/       # Page components
│   ├── lib/            # Utility functions
│   ├── assets/         # Compiled assets
│   └── environments/   # Environment configs
├── scripts/            # Build and data scripts
└── e2e/               # End-to-end tests
```

### Key Files

- `package.json` - Dependencies and scripts
- `angular.json` - Angular CLI configuration
- `tsconfig.json` - TypeScript configuration
- `vitest.config.ts` - Test configuration
- `netlify.toml` - Deployment configuration

---

## Development Commands

```bash
# Development
pnpm start              # Start dev server
pnpm run build          # Build for production
pnpm run watch          # Build in watch mode

# Code Quality
pnpm run lint           # Run ESLint
pnpm run lint:fix       # Fix linting errors
pnpm run typecheck      # TypeScript type checking
pnpm run format         # Format code with Prettier
pnpm run format:check   # Check code formatting

# Testing
pnpm test               # Run unit tests
pnpm run test:coverage  # Run tests with coverage
pnpm run test:ui        # Run tests in UI mode
pnpm run e2e            # Run E2E tests

# Data Management
pnpm run data:fetch     # Fetch country data
pnpm run data:update    # Update and format data
```

---

## Getting Help

- **Issues**: [GitHub Issues](https://github.com/yourusername/3d-global-dashboard/issues)
- **Discussions**: [GitHub Discussions](https://github.com/yourusername/3d-global-dashboard/discussions)
- **Email**: your-email@example.com

---

## License

By contributing to this project, you agree that your contributions will be licensed under the MIT License.

---

Thank you for contributing! 🎉

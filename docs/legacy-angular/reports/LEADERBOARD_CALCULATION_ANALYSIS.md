# Leaderboard Calculation Analysis

## Current Calculation Logic

### 📊 **How Scores Are Calculated**

#### 1. **Total Score**

```typescript
// Source: user-stats.service.ts:377
const totalScore = currentStats.totalScore + newSession.finalScore;
```

- **Method**: Running cumulative sum
- **Formula**: `Total Score = Sum of all game session scores`
- **Example**: If you score 100, 200, 150 → Total = 450

#### 2. **Total Games**

```typescript
// Source: user-stats.service.ts:376
const totalGames = currentStats.totalGames + 1;
```

- **Method**: Counter incremented after each completed game
- **Formula**: `Total Games = Number of completed sessions`
- **Example**: 3 games played → Total Games = 3

#### 3. **Average Score**

```typescript
// Source: user-stats.service.ts:378
const averageScore = totalScore / totalGames;
```

- **Method**: Simple arithmetic mean (NOT rounded in database)
- **Formula**: `Average = Total Score ÷ Total Games`
- **Example**: 450 total score ÷ 3 games = **150.00**
- **Issue**: Stored as decimal (e.g., 256.789) in database
- **Display**: Rounded in leaderboard UI (257)

#### 4. **Best Score**

```typescript
// Source: user-stats.service.ts:379
const bestScore = Math.max(currentStats.bestScore, newSession.finalScore);
```

- **Method**: Tracks highest score ever achieved
- **Formula**: `Best Score = MAX(all session scores)`
- **Example**: Scores [100, 200, 150] → Best = 200

#### 5. **Best Streak**

```typescript
// Source: user-stats.service.ts:380
const bestStreak = Math.max(currentStats.bestStreak, newSession.bestStreak);
```

- **Method**: Tracks longest streak of consecutive wins
- **Formula**: `Best Streak = MAX(all session streaks)`
- **Note**: Calculated per session, then max is taken

---

## 🔍 **Issues Identified**

### ⚠️ Issue 1: Average Score Precision Inconsistency

**Location**: `user-stats.service.ts:378`

**Problem**:

- Database stores: `256.789` (decimal)
- Leaderboard displays: `257` (rounded)
- Can cause confusion when comparing stats

**Impact**: Low (cosmetic issue)

**Recommendation**:

```typescript
// OPTION A: Round when storing (recommended)
const averageScore = Math.round(totalScore / totalGames);

// OPTION B: Keep decimal, round only for display (current approach)
// Display: {{ averageScore | number:'1.0-0' }}
```

---

### ⚠️Issue 2: Average Calculation in Leaderboard Service

**Location**: `leaderboard.service.ts:320`

**Current Code**:

```typescript
const averageScore = totalGames > 0 ? Math.round(totalScore / totalGames) : 0;
```

**Problem**: Two different calculation methods

- **UserStatsService**: Stores decimal `totalScore / totalGames`
- **LeaderboardService**: Rounds `Math.round(totalScore / totalGames)`

**Impact**: Medium (potential data inconsistency)

**Recommendation**: Use the same rounding logic in both places

---

### ⚠️ Issue 3: No Validation for Score Integrity

**Location**: Multiple places

**Missing Checks**:

- No validation that `finalScore >= 0`
- No check for unrealistically high scores (e.g., score > 10,000)
- No validation that `totalGames > 0` before calculating average
- No handling of edge cases (e.g., corrupted data)

**Impact**: Medium (data integrity)

**Recommendation**:

```typescript
// Add validation
if (newSession.finalScore < 0) {
  this.logger.warn("Invalid negative score detected");
  return currentStats; // Don't update
}

// Add sanity checks
const MAX_REASONABLE_SCORE = 10000;
if (newSession.finalScore > MAX_REASONABLE_SCORE) {
  this.logger.warn("Unrealistically high score detected:", newSession.finalScore);
  // Still allow, but log for investigation
}
```

---

## ✅ **What's Working Well**

1. **Cumulative Totals**: Total score accumulation is correct
2. **Best Score Tracking**: Properly uses `Math.max()` to track personal best
3. **Game Counter**: Simple increment works reliably
4. **Atomic Updates**: Uses IndexedDB transactions for consistency

---

## 💡 **Recommendations**

### Priority 1: Consistency (High Impact)

**Fix the average score calculation inconsistency**

```typescript
// In user-stats.service.ts:378
// CHANGE FROM:
const averageScore = totalScore / totalGames;

// CHANGE TO:
const averageScore = Math.round(totalScore / totalGames);
```

**Why**: Ensures database and leaderboard display show same values

---

### Priority 2: Add Validation (Medium Impact)

**Add score validation to prevent invalid data**

```typescript
// In user-stats.service.ts:119 (saveSession method)
async saveSession(session: GameSession): Promise<void> {
  // Validate session before saving
  if (!session.completed) {
    this.logger.warn('Attempting to save incomplete session');
    return;
  }

  if (session.finalScore < 0) {
    this.logger.warn('Invalid negative score detected, skipping save');
    return;
  }

  // ... rest of save logic
}
```

**Why**: Prevents corrupted data from breaking stats

---

### Priority 3: Add Data Integrity Checks (Low Impact)

**Add periodic validation of stored stats**

```typescript
// New method to validate stats integrity
private validateStatsIntegrity(stats: UserStatsV1): boolean {
  if (stats.totalGames < 0) return false;
  if (stats.totalScore < 0) return false;
  if (stats.averageScore < 0) return false;
  if (stats.bestScore < 0) return false;
  if (stats.totalGames === 0 && stats.totalScore > 0) return false;
  return true;
}
```

**Why**: Catches data corruption early

---

## 📊 **Current Stats Example**

Based on your screenshot:

| Player | Score | Games | Avg | Calculation Check                |
| ------ | ----- | ----- | --- | -------------------------------- |
| king   | 8.7K  | 34    | 257 | 8,700 ÷ 34 = 255.88 ≈ **256** ⚠️ |
| dream  | 0     | 1     | 0   | 0 ÷ 1 = 0 ✅                     |
| chrism | 1.0K  | 2     | 510 | 1,000 ÷ 2 = 500 ≈ **500** ⚠️     |

**Issue**: "king" shows avg 257, but 8700÷34 = 255.88 (should show 256)
**Issue**: "chrism" shows avg 510, but 1000÷2 = 500 (should show 500)

**Likely Cause**:

- Total score might be higher than displayed (e.g., 8,738 actual vs 8.7K displayed)
- OR there's a rounding inconsistency in the display logic

---

## 🔧 **Suggested Fixes**

### Fix 1: Make Average Calculation Consistent

```typescript
// File: src/app/core/services/user-stats.service.ts
// Line: 378

// BEFORE:
const averageScore = totalScore / totalGames;

// AFTER:
const averageScore = Math.round(totalScore / totalGames);
```

### Fix 2: Add Input Validation

```typescript
// File: src/app/core/services/user-stats.service.ts
// Line: 119 (in saveSession method)

async saveSession(session: GameSession): Promise<void> {
  if (!this.db) {
    this.logger.warn('Database not initialized, cannot save session');
    return;
  }

  // ADD THIS VALIDATION:
  if (!session.completed) {
    this.logger.warn('Cannot save incomplete session');
    return;
  }

  if (session.finalScore < 0) {
    this.logger.error('Invalid negative score detected:', session.finalScore);
    return;
  }

  if (session.finalScore > 10000) {
    this.logger.warn('Unusually high score detected:', session.finalScore);
    // Continue anyway, but log for investigation
  }

  // ... rest of existing code
}
```

### Fix 3: Display Exact Values in Leaderboard

```typescript
// File: Show actual total score (not rounded to K)
// This helps debug calculation issues

// In leaderboard component template:
<div>{{ entry.totalScore | number }}</div>  <!-- Shows 8738 instead of 8.7K -->
```

---

## 🎯 **Summary**

### Current System:

- ✅ Scores accumulate correctly
- ✅ Best scores tracked properly
- ⚠️ Average score has rounding inconsistency
- ⚠️ No validation for invalid scores
- ⚠️ Display rounds to "K" making it hard to verify calculations

### Recommended Improvements:

1. **Round average score consistently** (both in storage and display)
2. **Add validation** for negative/invalid scores
3. **Consider showing exact total scores** (not rounded to K) for transparency

### Impact:

- **Low risk** changes (mostly adding validation and consistency)
- **High value** for data integrity and user trust
- **Easy to implement** (1-2 hours of work)

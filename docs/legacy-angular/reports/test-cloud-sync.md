# Cloud Sync Testing Guide

## Prerequisites

- ✅ Supabase project created
- ✅ Database schema SQL executed
- ✅ Environment variables configured
- ✅ User account created and tested

---

## Test 1: Upload Data to Cloud (Sync To Cloud)

### Step 1: Generate Local Data

1. Open http://localhost:4200/quiz
2. Play a few quiz games (at least 2-3 complete games)
3. Make sure you complete the games to generate sessions

### Step 2: Test Manual Sync

Open browser console (F12 → Console) and run:

```javascript
// Get the CloudSyncService
const appRoot = document.querySelector("app-root");
const injector = window.ng?.getComponent(appRoot)?.injector;
const cloudSync = injector?.get(CloudSyncService);
const supabase = injector?.get(SupabaseService);

// Check authentication status
console.log("🔐 Auth Status:", {
  isAuthenticated: supabase.isAuthenticated(),
  currentUser: supabase.currentUser(),
});

// Force a sync to cloud
console.log("☁️ Starting cloud sync...");
await cloudSync.syncToCloud();

// Check sync status
console.log("📊 Sync Status:", cloudSync.getSyncStatus());
```

**Expected Output:**

```
✅ Successfully applied selection to: "CloudSyncService" (1 meshes)
[CloudSync] Synced 3 sessions and stats to cloud
📊 Sync Status: {
  status: 'synced',
  lastSyncTime: [Date],
  error: null,
  pendingCount: 0,
  isAuthenticated: true
}
```

---

## Test 2: Verify Data in Supabase Dashboard

### Step 1: Check Quiz Sessions Table

1. Go to https://supabase.com/dashboard
2. Select your project
3. Go to **Table Editor** → **quiz_sessions**
4. You should see your quiz sessions with:
   - Unique IDs
   - Your user_id
   - Mode (find-country, capital-match, etc.)
   - Scores and streaks
   - Questions data (JSON)

### Step 2: Check User Stats Table

1. Go to **Table Editor** → **user_stats**
2. You should see one row with your user_id containing:
   - total_games
   - average_score
   - best_score
   - best_streak
   - games_by_mode (JSON with stats per mode)

**Screenshot what you see and verify the data matches your local games!**

---

## Test 3: Sync From Cloud (Download Data)

### Step 1: Clear Local Data

Open browser console and run:

```javascript
// Get services
const appRoot = document.querySelector("app-root");
const injector = window.ng?.getComponent(appRoot)?.injector;
const userStats = injector?.get(UserStatsService);

// Export data first (backup)
const backup = await userStats.exportData();
console.log("💾 Backup created:", backup);

// Clear all local data
await userStats.clearAllData();
console.log("🗑️ Local data cleared");

// Verify it's empty
const stats = await userStats.getStats();
console.log("📊 Current stats:", stats); // Should be null
```

### Step 2: Trigger Sync From Cloud

Refresh the page or run:

```javascript
// Get CloudSyncService
const appRoot = document.querySelector("app-root");
const injector = window.ng?.getComponent(appRoot)?.injector;
const cloudSync = injector?.get(CloudSyncService);

// Download from cloud
console.log("☁️ Syncing from cloud...");
await cloudSync.syncFromCloud();

// Check if data was restored
const userStats = injector?.get(UserStatsService);
const stats = await userStats.getStats();
console.log("📊 Restored stats:", stats);
```

**Expected Output:**

```
[CloudSync] Synced data from cloud
📊 Restored stats: {
  version: 1,
  totalGames: 3,
  averageScore: 850,
  bestScore: 1200,
  bestStreak: 5,
  gamesByMode: { ... }
}
```

---

## Test 4: Automatic Sync (Debounced)

The CloudSyncService automatically syncs data 5 seconds after user activity.

### Test It:

1. Play another quiz game
2. Wait 5 seconds after completing it
3. Check browser console - you should see:

   ```
   [CloudSync] Synced 1 sessions and stats to cloud
   ```

4. Go to Supabase Dashboard → **Table Editor** → **quiz_sessions**
5. Refresh the table - you should see the new session appear!

---

## Test 5: Anonymous User Migration

This tests that local data is preserved when a user signs up.

### Step 1: Sign Out

```javascript
const appRoot = document.querySelector("app-root");
const injector = window.ng?.getComponent(appRoot)?.injector;
const supabase = injector?.get(SupabaseService);

await supabase.signOut();
console.log("👋 Signed out");
```

### Step 2: Play Games While Anonymous

1. Play 2-3 quiz games while signed out
2. This creates local-only data

### Step 3: Sign Up or Sign In

```javascript
const appRoot = document.querySelector("app-root");
const injector = window.ng?.getComponent(appRoot)?.injector;
const supabase = injector?.get(SupabaseService);

// Sign in (use your existing account)
await supabase.signIn("your@email.com", "your-password");
console.log("✅ Signed in");
```

### Step 4: Verify Migration

The CloudSyncService should automatically:

1. Detect you signed in (via Angular effect)
2. Upload your anonymous local data to your authenticated account
3. Merge it with any existing cloud data

Check console for:

```
[CloudSync] User authenticated, syncing from cloud...
[CloudSync] Synced X sessions and stats to cloud
```

Then verify in Supabase that your anonymous sessions are now associated with your user_id!

---

## Troubleshooting

### Error: "User not authenticated"

- Check: `supabase.isAuthenticated()` should return `true`
- Fix: Sign in again with `supabase.signIn(email, password)`

### Error: "Failed to upload sessions"

- Check browser console for detailed error
- Verify RLS policies exist in Supabase Dashboard → Authentication → Policies
- Make sure you ran the complete `supabase-schema.sql`

### No data appears in Supabase

- Check Network tab (F12 → Network) for failed requests
- Verify `environment.ts` has correct Supabase credentials
- Check Supabase Dashboard → Project Settings → API for correct URL/key

### Sync status shows 'error'

```javascript
const cloudSync = injector?.get(CloudSyncService);
console.log("Error details:", cloudSync.syncError());
```

---

## Success Criteria ✅

You've successfully tested cloud sync when:

- ✅ **Upload works**: Sessions appear in Supabase after `syncToCloud()`
- ✅ **Download works**: Clearing local data and syncing from cloud restores it
- ✅ **Auto-sync works**: New games automatically upload after 5 seconds
- ✅ **Migration works**: Anonymous data is preserved when signing up
- ✅ **No errors**: Console shows success messages, no errors

---

**Next Step**: Once all tests pass, you can implement the UI for authentication (Phase 5)!

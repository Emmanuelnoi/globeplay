-- ============================================
-- Leaderboard Demo Seed
-- ============================================
-- Purpose:
-- Seed demo leaderboard rows for the GlobePlay app.
--
-- How to use:
-- 1. In Supabase Dashboard, create these Auth users:
--    - albeedavi3@gmail.com
--    - bevtims983@gmail.com
--    - chrism@gmail.com
--    - jayjasonn4@gmail.com
--    - karinanavar07@gmail.com
--    - klamdash33@gmail.com
--    - samjone1s@gmail.com
--    - sandymadison12@gmail.com
--    - think@gmail.com
--    - vanss@gmail.com
-- 2. Run this SQL in the Supabase SQL Editor.
-- 3. Open the app and visit the leaderboard.
--
-- Notes:
-- - This file is rerunnable.
-- - It seeds global, weekly, and monthly rows.
-- - It assumes the Auth users already exist in auth.users.
-- - Display names are assigned here through the profiles upsert.
-- ============================================

CREATE TABLE IF NOT EXISTS public.leaderboard_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  leaderboard_type TEXT NOT NULL,
  game_mode TEXT NOT NULL DEFAULT 'all',
  total_score INTEGER NOT NULL DEFAULT 0,
  total_games INTEGER NOT NULL DEFAULT 0,
  average_score NUMERIC(10,2) NOT NULL DEFAULT 0,
  best_score INTEGER NOT NULL DEFAULT 0,
  best_streak INTEGER NOT NULL DEFAULT 0,
  countries_discovered INTEGER NOT NULL DEFAULT 0,
  achievements_unlocked INTEGER NOT NULL DEFAULT 0,
  rank INTEGER,
  percentile NUMERIC(5,2),
  last_updated TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  period_start TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  period_end TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.leaderboard_entries
ADD COLUMN IF NOT EXISTS game_mode TEXT NOT NULL DEFAULT 'all';

ALTER TABLE public.leaderboard_entries
ADD COLUMN IF NOT EXISTS total_score INTEGER NOT NULL DEFAULT 0;

ALTER TABLE public.leaderboard_entries
ADD COLUMN IF NOT EXISTS total_games INTEGER NOT NULL DEFAULT 0;

ALTER TABLE public.leaderboard_entries
ADD COLUMN IF NOT EXISTS average_score NUMERIC(10,2) NOT NULL DEFAULT 0;

ALTER TABLE public.leaderboard_entries
ADD COLUMN IF NOT EXISTS best_score INTEGER NOT NULL DEFAULT 0;

ALTER TABLE public.leaderboard_entries
ADD COLUMN IF NOT EXISTS best_streak INTEGER NOT NULL DEFAULT 0;

ALTER TABLE public.leaderboard_entries
ADD COLUMN IF NOT EXISTS countries_discovered INTEGER NOT NULL DEFAULT 0;

ALTER TABLE public.leaderboard_entries
ADD COLUMN IF NOT EXISTS achievements_unlocked INTEGER NOT NULL DEFAULT 0;

ALTER TABLE public.leaderboard_entries
ADD COLUMN IF NOT EXISTS rank INTEGER;

ALTER TABLE public.leaderboard_entries
ADD COLUMN IF NOT EXISTS percentile NUMERIC(5,2);

ALTER TABLE public.leaderboard_entries
ADD COLUMN IF NOT EXISTS last_updated TIMESTAMPTZ NOT NULL DEFAULT NOW();

ALTER TABLE public.leaderboard_entries
ADD COLUMN IF NOT EXISTS period_start TIMESTAMPTZ NOT NULL DEFAULT NOW();

ALTER TABLE public.leaderboard_entries
ADD COLUMN IF NOT EXISTS period_end TIMESTAMPTZ;

ALTER TABLE public.leaderboard_entries
ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

ALTER TABLE public.leaderboard_entries
ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

CREATE UNIQUE INDEX IF NOT EXISTS idx_leaderboard_entries_unique
ON public.leaderboard_entries (user_id, leaderboard_type, game_mode, period_start);

CREATE INDEX IF NOT EXISTS idx_leaderboard_entries_type_mode_rank
ON public.leaderboard_entries (leaderboard_type, game_mode, rank);

ALTER TABLE public.leaderboard_entries ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'leaderboard_entries'
      AND policyname = 'Leaderboard is publicly readable'
  ) THEN
    CREATE POLICY "Leaderboard is publicly readable"
    ON public.leaderboard_entries
    FOR SELECT
    USING (true);
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'leaderboard_entries'
      AND policyname = 'Users can insert own leaderboard entries'
  ) THEN
    CREATE POLICY "Users can insert own leaderboard entries"
    ON public.leaderboard_entries
    FOR INSERT
    WITH CHECK (auth.uid() = user_id);
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'leaderboard_entries'
      AND policyname = 'Users can update own leaderboard entries'
  ) THEN
    CREATE POLICY "Users can update own leaderboard entries"
    ON public.leaderboard_entries
    FOR UPDATE
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.update_leaderboard_entries_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS update_leaderboard_entries_updated_at ON public.leaderboard_entries;

CREATE TRIGGER update_leaderboard_entries_updated_at
BEFORE UPDATE ON public.leaderboard_entries
FOR EACH ROW
EXECUTE FUNCTION public.update_leaderboard_entries_updated_at();

WITH demo_users AS (
  SELECT
    id,
    email,
    CASE email
      WHEN 'albeedavi3@gmail.com' THEN 'Albee'
      WHEN 'bevtims983@gmail.com' THEN 'Beverly'
      WHEN 'chrism@gmail.com' THEN 'Chris'
      WHEN 'jayjasonn4@gmail.com' THEN 'Terra'
      WHEN 'karinanavar07@gmail.com' THEN 'Jay'
      WHEN 'klamdash33@gmail.com' THEN 'Kira'
      WHEN 'samjone1s@gmail.com' THEN 'James'
      WHEN 'sandymadison12@gmail.com' THEN 'Alex'
      WHEN 'think@gmail.com' THEN 'Sam'
      WHEN 'vanss@gmail.com' THEN 'Dave'
    END AS display_name
  FROM auth.users
  WHERE email IN (
    'albeedavi3@gmail.com',
    'bevtims983@gmail.com',
    'chrism@gmail.com',
    'jayjasonn4@gmail.com',
    'karinanavar07@gmail.com',
    'klamdash33@gmail.com',
    'samjone1s@gmail.com',
    'sandymadison12@gmail.com',
    'think@gmail.com',
    'vanss@gmail.com'
  )
)
INSERT INTO public.profiles (id, email, display_name)
SELECT id, email, display_name
FROM demo_users
ON CONFLICT (id) DO UPDATE
SET
  email = EXCLUDED.email,
  display_name = EXCLUDED.display_name;

WITH demo_users AS (
  SELECT id, email
  FROM auth.users
  WHERE email IN (
    'albeedavi3@gmail.com',
    'bevtims983@gmail.com',
    'chrism@gmail.com',
    'jayjasonn4@gmail.com',
    'karinanavar07@gmail.com',
    'klamdash33@gmail.com',
    'samjone1s@gmail.com',
    'sandymadison12@gmail.com',
    'think@gmail.com',
    'vanss@gmail.com'
  )
)
DELETE FROM public.leaderboard_entries le
USING demo_users du
WHERE le.user_id = du.id;

WITH demo_users AS (
  SELECT
    id,
    email,
    CASE email
      WHEN 'albeedavi3@gmail.com' THEN 1
      WHEN 'bevtims983@gmail.com' THEN 2
      WHEN 'chrism@gmail.com' THEN 3
      WHEN 'jayjasonn4@gmail.com' THEN 4
      WHEN 'karinanavar07@gmail.com' THEN 5
      WHEN 'klamdash33@gmail.com' THEN 6
      WHEN 'samjone1s@gmail.com' THEN 7
      WHEN 'sandymadison12@gmail.com' THEN 8
      WHEN 'think@gmail.com' THEN 9
      WHEN 'vanss@gmail.com' THEN 10
    END AS position
  FROM auth.users
  WHERE email IN (
    'albeedavi3@gmail.com',
    'bevtims983@gmail.com',
    'chrism@gmail.com',
    'jayjasonn4@gmail.com',
    'karinanavar07@gmail.com',
    'klamdash33@gmail.com',
    'samjone1s@gmail.com',
    'sandymadison12@gmail.com',
    'think@gmail.com',
    'vanss@gmail.com'
  )
)
INSERT INTO public.leaderboard_entries (
  user_id,
  leaderboard_type,
  game_mode,
  total_score,
  total_games,
  average_score,
  best_score,
  best_streak,
  countries_discovered,
  achievements_unlocked,
  rank,
  percentile,
  last_updated,
  period_start,
  period_end
)
SELECT
  id,
  'global',
  'all',
  CASE position
    WHEN 1 THEN 9820
    WHEN 2 THEN 9140
    WHEN 3 THEN 8735
    WHEN 4 THEN 8210
    WHEN 5 THEN 7900
    WHEN 6 THEN 7425
    WHEN 7 THEN 7010
    WHEN 8 THEN 6680
    WHEN 9 THEN 6315
    ELSE 5980
  END,
  CASE position
    WHEN 1 THEN 118
    WHEN 2 THEN 109
    WHEN 3 THEN 101
    WHEN 4 THEN 95
    WHEN 5 THEN 88
    WHEN 6 THEN 81
    WHEN 7 THEN 74
    WHEN 8 THEN 70
    WHEN 9 THEN 66
    ELSE 61
  END,
  CASE position
    WHEN 1 THEN 83.22
    WHEN 2 THEN 83.85
    WHEN 3 THEN 86.49
    WHEN 4 THEN 86.42
    WHEN 5 THEN 89.77
    WHEN 6 THEN 91.67
    WHEN 7 THEN 94.73
    WHEN 8 THEN 95.43
    WHEN 9 THEN 95.68
    ELSE 98.03
  END,
  CASE position
    WHEN 1 THEN 145
    WHEN 2 THEN 138
    WHEN 3 THEN 131
    WHEN 4 THEN 127
    WHEN 5 THEN 120
    WHEN 6 THEN 114
    WHEN 7 THEN 108
    WHEN 8 THEN 103
    WHEN 9 THEN 99
    ELSE 96
  END,
  CASE position
    WHEN 1 THEN 24
    WHEN 2 THEN 19
    WHEN 3 THEN 18
    WHEN 4 THEN 15
    WHEN 5 THEN 13
    WHEN 6 THEN 11
    WHEN 7 THEN 10
    WHEN 8 THEN 9
    WHEN 9 THEN 8
    ELSE 7
  END,
  CASE position
    WHEN 1 THEN 203
    WHEN 2 THEN 190
    WHEN 3 THEN 176
    WHEN 4 THEN 162
    WHEN 5 THEN 151
    WHEN 6 THEN 139
    WHEN 7 THEN 127
    WHEN 8 THEN 118
    WHEN 9 THEN 107
    ELSE 96
  END,
  CASE position
    WHEN 1 THEN 14
    WHEN 2 THEN 12
    WHEN 3 THEN 11
    WHEN 4 THEN 10
    WHEN 5 THEN 8
    WHEN 6 THEN 7
    WHEN 7 THEN 6
    WHEN 8 THEN 5
    WHEN 9 THEN 4
    ELSE 3
  END,
  position,
  CASE position
    WHEN 1 THEN 100.00
    WHEN 2 THEN 90.00
    WHEN 3 THEN 80.00
    WHEN 4 THEN 70.00
    WHEN 5 THEN 60.00
    WHEN 6 THEN 50.00
    WHEN 7 THEN 40.00
    WHEN 8 THEN 30.00
    WHEN 9 THEN 20.00
    ELSE 10.00
  END,
  NOW(),
  TO_TIMESTAMP(0),
  NULL
FROM demo_users;

WITH bounds AS (
  SELECT
    DATE_TRUNC('week', NOW())::timestamptz AS week_start,
    (DATE_TRUNC('week', NOW()) + INTERVAL '6 days 23 hours 59 minutes 59 seconds')::timestamptz AS week_end,
    DATE_TRUNC('month', NOW())::timestamptz AS month_start,
    (DATE_TRUNC('month', NOW()) + INTERVAL '1 month - 1 second')::timestamptz AS month_end
),
demo_users AS (
  SELECT
    id,
    email,
    CASE email
      WHEN 'albeedavi3@gmail.com' THEN 1
      WHEN 'bevtims983@gmail.com' THEN 6
      WHEN 'chrism@gmail.com' THEN 1
      WHEN 'jayjasonn4@gmail.com' THEN 8
      WHEN 'karinanavar07@gmail.com' THEN 5
      WHEN 'klamdash33@gmail.com' THEN 10
      WHEN 'samjone1s@gmail.com' THEN 2
      WHEN 'sandymadison12@gmail.com' THEN 4
      WHEN 'think@gmail.com' THEN 7
      WHEN 'vanss@gmail.com' THEN 9
    END AS weekly_position,
    CASE email
      WHEN 'albeedavi3@gmail.com' THEN 2
      WHEN 'bevtims983@gmail.com' THEN 5
      WHEN 'chrism@gmail.com' THEN 4
      WHEN 'jayjasonn4@gmail.com' THEN 6
      WHEN 'karinanavar07@gmail.com' THEN 1
      WHEN 'klamdash33@gmail.com' THEN 3
      WHEN 'samjone1s@gmail.com' THEN 8
      WHEN 'sandymadison12@gmail.com' THEN 7
      WHEN 'think@gmail.com' THEN 10
      WHEN 'vanss@gmail.com' THEN 9
    END AS monthly_position
  FROM auth.users
  WHERE email IN (
    'albeedavi3@gmail.com',
    'bevtims983@gmail.com',
    'chrism@gmail.com',
    'jayjasonn4@gmail.com',
    'karinanavar07@gmail.com',
    'klamdash33@gmail.com',
    'samjone1s@gmail.com',
    'sandymadison12@gmail.com',
    'think@gmail.com',
    'vanss@gmail.com'
  )
)
INSERT INTO public.leaderboard_entries (
  user_id,
  leaderboard_type,
  game_mode,
  total_score,
  total_games,
  average_score,
  best_score,
  best_streak,
  countries_discovered,
  achievements_unlocked,
  rank,
  percentile,
  last_updated,
  period_start,
  period_end
)
SELECT
  du.id,
  seeded.leaderboard_type,
  'all',
  seeded.total_score,
  seeded.total_games,
  seeded.average_score,
  seeded.best_score,
  seeded.best_streak,
  seeded.countries_discovered,
  seeded.achievements_unlocked,
  seeded.rank_position,
  CASE seeded.rank_position
    WHEN 1 THEN 100.00
    WHEN 2 THEN 90.00
    WHEN 3 THEN 80.00
    WHEN 4 THEN 70.00
    WHEN 5 THEN 60.00
    WHEN 6 THEN 50.00
    WHEN 7 THEN 40.00
    WHEN 8 THEN 30.00
    WHEN 9 THEN 20.00
    ELSE 10.00
  END,
  NOW(),
  seeded.period_start,
  seeded.period_end
FROM demo_users du
CROSS JOIN bounds b
CROSS JOIN LATERAL (
  VALUES
    (
      'weekly',
      du.weekly_position,
      CASE du.weekly_position
        WHEN 1 THEN 1240
        WHEN 2 THEN 1160
        WHEN 3 THEN 1095
        WHEN 4 THEN 980
        WHEN 5 THEN 905
        WHEN 6 THEN 840
        WHEN 7 THEN 780
        WHEN 8 THEN 725
        WHEN 9 THEN 690
        ELSE 645
      END,
      CASE du.weekly_position
        WHEN 1 THEN 14
        WHEN 2 THEN 13
        WHEN 3 THEN 12
        WHEN 4 THEN 11
        WHEN 5 THEN 10
        WHEN 6 THEN 9
        WHEN 7 THEN 8
        WHEN 8 THEN 8
        WHEN 9 THEN 7
        ELSE 7
      END,
      CASE du.weekly_position
        WHEN 1 THEN 88.57
        WHEN 2 THEN 89.23
        WHEN 3 THEN 91.25
        WHEN 4 THEN 89.09
        WHEN 5 THEN 90.50
        WHEN 6 THEN 93.33
        WHEN 7 THEN 97.50
        WHEN 8 THEN 90.63
        WHEN 9 THEN 98.57
        ELSE 92.14
      END,
      CASE du.weekly_position
        WHEN 1 THEN 132
        WHEN 2 THEN 126
        WHEN 3 THEN 121
        WHEN 4 THEN 118
        WHEN 5 THEN 110
        WHEN 6 THEN 105
        WHEN 7 THEN 99
        WHEN 8 THEN 96
        WHEN 9 THEN 91
        ELSE 89
      END,
      CASE du.weekly_position
        WHEN 1 THEN 8
        WHEN 2 THEN 7
        WHEN 3 THEN 7
        WHEN 4 THEN 6
        WHEN 5 THEN 5
        WHEN 6 THEN 5
        WHEN 7 THEN 4
        WHEN 8 THEN 4
        WHEN 9 THEN 3
        ELSE 3
      END,
      CASE du.weekly_position
        WHEN 1 THEN 203
        WHEN 2 THEN 190
        WHEN 3 THEN 176
        WHEN 4 THEN 162
        WHEN 5 THEN 151
        WHEN 6 THEN 139
        WHEN 7 THEN 127
        WHEN 8 THEN 118
        WHEN 9 THEN 107
        ELSE 96
      END,
      CASE du.weekly_position
        WHEN 1 THEN 14
        WHEN 2 THEN 12
        WHEN 3 THEN 11
        WHEN 4 THEN 10
        WHEN 5 THEN 8
        WHEN 6 THEN 7
        WHEN 7 THEN 6
        WHEN 8 THEN 5
        WHEN 9 THEN 4
        ELSE 3
      END,
      b.week_start,
      b.week_end
    ),
    (
      'monthly',
      du.monthly_position,
      CASE du.monthly_position
        WHEN 1 THEN 3880
        WHEN 2 THEN 3620
        WHEN 3 THEN 3445
        WHEN 4 THEN 3210
        WHEN 5 THEN 2975
        WHEN 6 THEN 2810
        WHEN 7 THEN 2590
        WHEN 8 THEN 2415
        WHEN 9 THEN 2280
        ELSE 2110
      END,
      CASE du.monthly_position
        WHEN 1 THEN 42
        WHEN 2 THEN 40
        WHEN 3 THEN 37
        WHEN 4 THEN 35
        WHEN 5 THEN 33
        WHEN 6 THEN 31
        WHEN 7 THEN 29
        WHEN 8 THEN 27
        WHEN 9 THEN 25
        ELSE 23
      END,
      CASE du.monthly_position
        WHEN 1 THEN 92.38
        WHEN 2 THEN 90.50
        WHEN 3 THEN 93.11
        WHEN 4 THEN 91.71
        WHEN 5 THEN 90.15
        WHEN 6 THEN 90.65
        WHEN 7 THEN 89.31
        WHEN 8 THEN 89.44
        WHEN 9 THEN 91.20
        ELSE 91.74
      END,
      CASE du.monthly_position
        WHEN 1 THEN 141
        WHEN 2 THEN 137
        WHEN 3 THEN 129
        WHEN 4 THEN 125
        WHEN 5 THEN 117
        WHEN 6 THEN 112
        WHEN 7 THEN 106
        WHEN 8 THEN 102
        WHEN 9 THEN 97
        ELSE 93
      END,
      CASE du.monthly_position
        WHEN 1 THEN 15
        WHEN 2 THEN 13
        WHEN 3 THEN 12
        WHEN 4 THEN 11
        WHEN 5 THEN 9
        WHEN 6 THEN 8
        WHEN 7 THEN 7
        WHEN 8 THEN 6
        WHEN 9 THEN 5
        ELSE 4
      END,
      CASE du.monthly_position
        WHEN 1 THEN 203
        WHEN 2 THEN 190
        WHEN 3 THEN 176
        WHEN 4 THEN 162
        WHEN 5 THEN 151
        WHEN 6 THEN 139
        WHEN 7 THEN 127
        WHEN 8 THEN 118
        WHEN 9 THEN 107
        ELSE 96
      END,
      CASE du.monthly_position
        WHEN 1 THEN 14
        WHEN 2 THEN 12
        WHEN 3 THEN 11
        WHEN 4 THEN 10
        WHEN 5 THEN 8
        WHEN 6 THEN 7
        WHEN 7 THEN 6
        WHEN 8 THEN 5
        WHEN 9 THEN 4
        ELSE 3
      END,
      b.month_start,
      b.month_end
    )
) AS seeded(
  leaderboard_type,
  rank_position,
  total_score,
  total_games,
  average_score,
  best_score,
  best_streak,
  countries_discovered,
  achievements_unlocked,
  period_start,
  period_end
);

SELECT
  p.display_name,
  le.leaderboard_type,
  le.total_score,
  le.rank,
  le.period_start,
  le.period_end
FROM public.leaderboard_entries le
JOIN public.profiles p ON p.id = le.user_id
WHERE p.email IN (
  'albeedavi3@gmail.com',
  'bevtims983@gmail.com',
  'chrism@gmail.com',
  'jayjasonn4@gmail.com',
  'karinanavar07@gmail.com',
  'klamdash33@gmail.com',
  'samjone1s@gmail.com',
  'sandymadison12@gmail.com',
  'think@gmail.com',
  'vanss@gmail.com'
)
ORDER BY le.leaderboard_type, le.rank;

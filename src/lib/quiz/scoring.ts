import type { Difficulty } from "./contracts";

export const QUESTION_TIME_LIMITS = {
  easy: 60_000,
  medium: 45_000,
  hard: 30_000,
} as const;
export const BASE_POINTS = { easy: 100, medium: 200, hard: 400 } as const;
export const CHOICE_COUNTS = { easy: 4, medium: 6, hard: 8 } as const;

/** Angular parity: streak is a statistic, not a multiplier. Elapsed is active time in ms. */
export function scoreAnswer(
  difficulty: Difficulty,
  correct: boolean,
  elapsed: number,
) {
  if (!Number.isFinite(elapsed) || elapsed < 0)
    throw new Error("Invalid elapsed time");
  const basePoints = correct ? BASE_POINTS[difficulty] : 0;
  const timeRemaining = Math.max(0, QUESTION_TIME_LIMITS[difficulty] - elapsed);
  const timeBonus = correct
    ? Math.round(
        basePoints * 0.5 * (timeRemaining / QUESTION_TIME_LIMITS[difficulty]),
      )
    : 0;
  return { basePoints, timeBonus, totalPoints: basePoints + timeBonus };
}

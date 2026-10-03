export const QUIZ_MODES = [
  "find-country",
  "capital-match",
  "flag-id",
  "facts-guess",
] as const;
export const DIFFICULTIES = ["easy", "medium", "hard"] as const;
export const QUESTION_COUNTS = [5, 10, 15, 20] as const;
export type QuizMode = (typeof QUIZ_MODES)[number];
export type Difficulty = (typeof DIFFICULTIES)[number];
export interface QuizConfiguration {
  readonly mode: QuizMode;
  readonly difficulty: Difficulty;
  readonly questionCount: number;
  readonly practice?: boolean;
  readonly seed: string;
}
export interface QuizQuestion {
  readonly id: string;
  readonly type: QuizMode;
  readonly prompt: string;
  readonly correctAnswer: string;
  readonly choices?: readonly string[];
  readonly explanation: string;
  readonly concept: string;
  readonly metadata: {
    readonly countryId: string;
    readonly countryName: string;
    readonly flagCode?: string;
    readonly flagEmoji?: string;
    readonly factType?: string;
    readonly factValue?: number;
    readonly direction?: "highest" | "lowest";
  };
}
export interface QuizResult {
  readonly questionId: string;
  readonly selectedAnswer: string;
  readonly correctAnswer: string;
  readonly isCorrect: boolean;
  readonly timeSpent: number;
  readonly pointsEarned: number;
  readonly streakAtTime: number;
  readonly outcome: "answered" | "skipped" | "timeout";
}
export type RecentCountries = Readonly<
  Partial<Record<QuizMode, readonly string[]>>
>;

export function validateConfiguration(config: QuizConfiguration): void {
  if (
    !QUIZ_MODES.includes(config.mode) ||
    !DIFFICULTIES.includes(config.difficulty) ||
    !(config.practice === true
      ? Number.isInteger(config.questionCount) &&
        config.questionCount >= 1 &&
        config.questionCount <= 20
      : QUESTION_COUNTS.includes(
          config.questionCount as (typeof QUESTION_COUNTS)[number],
        )) ||
    typeof config.seed !== "string" ||
    !config.seed.trim() ||
    config.seed.length > 200
  ) {
    throw new Error("Invalid quiz configuration");
  }
}

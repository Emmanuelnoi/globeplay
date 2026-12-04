import { z } from "zod";
import {
  createQuizState,
  elapsedQuestionTime,
  type QuizState,
} from "./quiz-reducer";
import { DIFFICULTIES, QUIZ_MODES, type RecentCountries } from "./contracts";
import { QUESTION_TIME_LIMITS, scoreAnswer } from "./scoring";
import { getCountryById } from "@/lib/countries/country-catalog";

export { question as quizQuestionSchema };

const number = z.number().finite().nonnegative().max(8_640_000_000_000_000);
const count = number.int();
const text = z.string().min(1).max(2000);
const configuration = z
  .object({
    mode: z.enum(QUIZ_MODES),
    difficulty: z.enum(DIFFICULTIES),
    questionCount: count.min(1).max(20),
    seed: text.max(200),
    practice: z.boolean().optional(),
  })
  .strict();
const question = z
  .object({
    id: text,
    type: z.enum(QUIZ_MODES),
    prompt: text,
    correctAnswer: text,
    choices: z.array(text).max(8).optional(),
    explanation: text,
    concept: text,
    metadata: z
      .object({
        countryId: text,
        countryName: text,
        flagCode: text.optional(),
        flagEmoji: text.optional(),
        factType: text.optional(),
        factValue: number.optional(),
        direction: z.enum(["highest", "lowest"]).optional(),
      })
      .strict(),
  })
  .strict();
const result = z
  .object({
    questionId: text,
    selectedAnswer: text,
    correctAnswer: text,
    isCorrect: z.boolean(),
    timeSpent: number,
    pointsEarned: count,
    streakAtTime: count,
    outcome: z.enum(["answered", "skipped", "timeout"]),
  })
  .strict();
const stateSchema = z
  .object({
    sessionId: text,
    configuration,
    questions: z.array(question).min(1).max(20),
    status: z.enum(["question", "paused", "feedback", "completed", "stopped"]),
    index: count.max(19),
    selected: text.nullable(),
    results: z.array(result).max(20),
    score: count,
    streak: count.max(20),
    bestStreak: count.max(20),
    startedAt: number,
    endedAt: number.nullable(),
    lastEventAt: number,
    activeSince: number,
    elapsedBeforePause: number,
  })
  .strict();
const recentSchema = z
  .object(
    Object.fromEntries(
      QUIZ_MODES.map((mode) => [mode, z.array(text).max(50).optional()]),
    ),
  )
  .strict();
export interface QuizJournal {
  state: QuizState;
  recent: RecentCountries;
  revision: number;
  owner: string;
}
const envelope = z
  .object({
    state: stateSchema,
    recent: recentSchema,
    revision: count.positive(),
    owner: text,
  })
  .strict();

/** Validate recovery as untrusted data; scoring and result ordering must agree with the engine. */
export function parseQuizJournal(raw: unknown): QuizJournal {
  const journal = envelope.parse(raw) as QuizJournal;
  const s = journal.state;
  createQuizState(s.sessionId, s.configuration, s.questions, s.startedAt);
  for (const q of s.questions) {
    const country = getCountryById(q.metadata.countryId)!;
    if (
      q.metadata.countryName !== country.name ||
      (q.type === "flag-id" && q.metadata.flagCode !== country.alpha2) ||
      (q.type === "capital-match" && q.correctAnswer !== country.capital) ||
      ((q.type === "flag-id" || q.type === "facts-guess") &&
        q.correctAnswer !== country.name)
    )
      throw new Error("Invalid quiz country metadata");
  }
  const limit = QUESTION_TIME_LIMITS[s.configuration.difficulty];
  let score = 0,
    streak = 0,
    best = 0;
  for (const [index, r] of s.results.entries()) {
    const q = s.questions[index];
    const correct =
      r.outcome === "answered" && r.selectedAnswer === q?.correctAnswer;
    streak = correct ? streak + 1 : 0;
    best = Math.max(best, streak);
    const points = scoreAnswer(
      s.configuration.difficulty,
      correct,
      r.timeSpent,
    ).totalPoints;
    if (
      !q ||
      r.questionId !== q.id ||
      r.correctAnswer !== q.correctAnswer ||
      r.isCorrect !== correct ||
      r.pointsEarned !== points ||
      r.streakAtTime !== streak ||
      r.timeSpent > limit ||
      (r.outcome === "timeout" &&
        (r.timeSpent !== limit || r.selectedAnswer !== "TIMEOUT")) ||
      (r.outcome === "skipped" && r.selectedAnswer !== "SKIPPED") ||
      (r.outcome === "answered" &&
        (r.timeSpent >= limit ||
          (q.type === "find-country"
            ? !getCountryById(r.selectedAnswer)
            : !q.choices?.includes(r.selectedAnswer))))
    )
      throw new Error("Invalid quiz results");
    score += points;
  }
  const terminal = s.status === "completed" || s.status === "stopped";
  const expected =
    s.status === "feedback"
      ? s.index + 1
      : s.status === "completed"
        ? s.questions.length
        : s.index;
  if (
    s.index >= s.questions.length ||
    (s.status === "completed" && s.index !== s.questions.length - 1) ||
    (s.status === "stopped"
      ? ![s.index, s.index + 1].includes(s.results.length)
      : s.results.length !== expected) ||
    score !== s.score ||
    best !== s.bestStreak ||
    streak !== s.streak ||
    s.lastEventAt < s.startedAt ||
    s.activeSince < s.startedAt ||
    s.activeSince > s.lastEventAt ||
    s.elapsedBeforePause > limit ||
    terminal !== (s.endedAt !== null) ||
    (s.endedAt !== null && s.endedAt !== s.lastEventAt) ||
    (s.selected &&
      (s.questions[s.index].type === "find-country"
        ? !getCountryById(s.selected)
        : !s.questions[s.index].choices?.includes(s.selected)))
  )
    throw new Error("Invalid quiz checkpoint");
  for (const ids of Object.values(journal.recent))
    if (ids?.some((id) => !getCountryById(id)))
      throw new Error("Invalid recent countries");
  return journal;
}

/** A crash freezes at the latest committed checkpoint, never charges hidden/reload time. */
export function recoverQuizState(state: QuizState): QuizState {
  return state.status === "question"
    ? {
        ...state,
        status: "paused",
        elapsedBeforePause: Math.min(
          QUESTION_TIME_LIMITS[state.configuration.difficulty],
          elapsedQuestionTime(state, state.lastEventAt),
        ),
      }
    : state;
}

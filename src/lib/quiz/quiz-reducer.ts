import { getCountryById } from "@/lib/countries/country-catalog";
import {
  type QuizConfiguration,
  type QuizQuestion,
  type QuizResult,
  validateConfiguration,
} from "./contracts";
import { CHOICE_COUNTS, QUESTION_TIME_LIMITS, scoreAnswer } from "./scoring";

export interface QuizState {
  readonly sessionId: string;
  readonly configuration: QuizConfiguration;
  readonly questions: readonly QuizQuestion[];
  readonly status: "question" | "paused" | "feedback" | "completed" | "stopped";
  readonly index: number;
  readonly selected: string | null;
  readonly results: readonly QuizResult[];
  readonly score: number;
  readonly streak: number;
  readonly bestStreak: number;
  readonly startedAt: number;
  readonly endedAt: number | null;
  readonly lastEventAt: number;
  readonly activeSince: number;
  readonly elapsedBeforePause: number;
}
export type QuizEvent =
  | {
      readonly type: "select";
      readonly questionId: string;
      readonly answer: string;
      readonly now: number;
    }
  | {
      readonly type: "confirm" | "skip" | "tick" | "next" | "clear";
      readonly questionId: string;
      readonly now: number;
    }
  | { readonly type: "pause" | "resume" | "stop"; readonly now: number };

/** Creation and all transitions are pure; caller owns clocks, visibility and persistence. */
export function createQuizState(
  sessionId: string,
  configuration: QuizConfiguration,
  questions: readonly QuizQuestion[],
  now: number,
): QuizState {
  validateConfiguration(configuration);
  if (
    !sessionId.trim() ||
    !Number.isFinite(now) ||
    now < 0 ||
    questions.length !== configuration.questionCount ||
    new Set(questions.map((question) => question.id)).size !==
      questions.length ||
    questions.some(
      (question) =>
        question.type !== configuration.mode ||
        !question.id ||
        !question.explanation ||
        !question.concept ||
        !getCountryById(question.metadata.countryId) ||
        !question.correctAnswer ||
        (configuration.mode === "find-country"
          ? question.correctAnswer !== question.metadata.countryId
          : question.choices?.length !==
            CHOICE_COUNTS[configuration.difficulty]) ||
        (question.choices &&
          (new Set(question.choices).size !== question.choices.length ||
            !question.choices.includes(question.correctAnswer))),
    )
  ) {
    throw new Error("Invalid quiz session");
  }
  return {
    sessionId,
    configuration: { ...configuration },
    questions: questions.map((question) => ({
      ...question,
      metadata: { ...question.metadata },
      ...(question.choices ? { choices: [...question.choices] } : {}),
    })),
    status: "question",
    index: 0,
    selected: null,
    results: [],
    score: 0,
    streak: 0,
    bestStreak: 0,
    startedAt: now,
    endedAt: null,
    lastEventAt: now,
    activeSince: now,
    elapsedBeforePause: 0,
  };
}

export function elapsedQuestionTime(state: QuizState, now: number): number {
  const currentTime = Number.isFinite(now) ? now : state.lastEventAt;
  return (
    state.elapsedBeforePause +
    (state.status === "question"
      ? Math.max(
          0,
          Math.max(currentTime, state.lastEventAt) - state.activeSince,
        )
      : 0)
  );
}
export function remainingQuestionTime(state: QuizState, now: number): number {
  if (state.status !== "question" && state.status !== "paused") return 0;
  return Math.max(
    0,
    QUESTION_TIME_LIMITS[state.configuration.difficulty] -
      elapsedQuestionTime(state, now),
  );
}
function record(
  state: QuizState,
  now: number,
  outcome: QuizResult["outcome"],
): QuizState {
  const question = state.questions[state.index];
  const limit = QUESTION_TIME_LIMITS[state.configuration.difficulty];
  const timeSpent = Math.min(limit, elapsedQuestionTime(state, now));
  const selectedAnswer =
    outcome === "answered"
      ? state.selected!
      : outcome === "timeout"
        ? "TIMEOUT"
        : "SKIPPED";
  const isCorrect =
    outcome === "answered" && selectedAnswer === question.correctAnswer;
  const pointsEarned = scoreAnswer(
    state.configuration.difficulty,
    isCorrect,
    timeSpent,
  ).totalPoints;
  const streak = isCorrect ? state.streak + 1 : 0;
  return {
    ...state,
    status: "feedback",
    lastEventAt: now,
    elapsedBeforePause: timeSpent,
    score: state.score + pointsEarned,
    streak,
    bestStreak: Math.max(state.bestStreak, streak),
    results: [
      ...state.results,
      {
        questionId: question.id,
        selectedAnswer,
        correctAnswer: question.correctAnswer,
        isCorrect,
        timeSpent,
        pointsEarned,
        streakAtTime: streak,
        outcome,
      },
    ],
  };
}

/** Timers pause on hidden documents and require an explicit resume. Manual Next keeps review accessible. */
export function quizReducer(state: QuizState, event: QuizEvent): QuizState {
  if (
    !Number.isFinite(event.now) ||
    event.now < 0 ||
    state.status === "completed" ||
    state.status === "stopped"
  )
    return state;
  const now = Math.max(state.lastEventAt, event.now);
  if (
    "questionId" in event &&
    event.questionId !== state.questions[state.index].id
  )
    return state;
  if (event.type === "stop")
    return {
      ...state,
      status: "stopped",
      endedAt: now,
      lastEventAt: now,
      selected: null,
    };
  if (event.type === "resume")
    return state.status === "paused"
      ? { ...state, status: "question", activeSince: now, lastEventAt: now }
      : state;
  if (event.type === "next") {
    if (state.status !== "feedback") return state;
    const index = state.index + 1;
    return index === state.questions.length
      ? {
          ...state,
          status: "completed",
          endedAt: now,
          lastEventAt: now,
          selected: null,
        }
      : {
          ...state,
          status: "question",
          index,
          selected: null,
          elapsedBeforePause: 0,
          activeSince: now,
          lastEventAt: now,
        };
  }
  if (state.status !== "question") return state;
  // Check the deadline before any selection/submission; throttled background ticks cannot award late points.
  if (
    elapsedQuestionTime(state, now) >=
    QUESTION_TIME_LIMITS[state.configuration.difficulty]
  )
    return record(state, now, "timeout");
  switch (event.type) {
    case "clear":
      return state.selected === null
        ? state
        : { ...state, selected: null, lastEventAt: now };
    case "pause":
      return {
        ...state,
        status: "paused",
        elapsedBeforePause: elapsedQuestionTime(state, now),
        lastEventAt: now,
      };
    case "select": {
      const question = state.questions[state.index];
      const allowed =
        question.type === "find-country"
          ? Boolean(getCountryById(event.answer))
          : question.choices?.includes(event.answer);
      return allowed
        ? { ...state, selected: event.answer, lastEventAt: now }
        : state;
    }
    case "confirm":
      return state.selected === null ? state : record(state, now, "answered");
    case "skip":
      return record(state, now, "skipped");
    case "tick":
      return { ...state, lastEventAt: now };
    default:
      return state;
  }
}

/** Legacy-compatible completed payload. Stopped sessions are not silently marked complete. */
export function completedSession(state: QuizState) {
  if (state.status !== "completed" || state.endedAt === null) return null;
  return {
    id: state.sessionId,
    configuration: state.configuration,
    questions: state.questions,
    results: state.results,
    startTime: new Date(state.startedAt).toISOString(),
    endTime: new Date(state.endedAt).toISOString(),
    finalScore: state.score,
    bestStreak: state.bestStreak,
    completed: true,
  };
}

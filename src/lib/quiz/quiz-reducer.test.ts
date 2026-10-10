import { describe, expect, it } from "vitest";
import { sessionDataSchema } from "@/lib/storage/schemas";
import { generateQuiz } from "./question-generator";
import {
  completedSession,
  createQuizState,
  quizReducer,
  remainingQuestionTime,
} from "./quiz-reducer";

const config = {
  mode: "capital-match",
  difficulty: "medium",
  questionCount: 5,
  seed: "reducer",
} as const;
const questions = generateQuiz(config).questions;
const start = () =>
  createQuizState("stable-session-id", config, questions, 1_000);

describe("pure quiz lifecycle", () => {
  it("requires a valid candidate, scores once and rejects stale events from earlier questions", () => {
    const initial = start();
    const id = questions[0].id;
    expect(
      quizReducer(initial, { type: "confirm", questionId: id, now: 1_010 }),
    ).toBe(initial);
    expect(
      quizReducer(initial, {
        type: "select",
        questionId: id,
        answer: "invalid",
        now: 1_010,
      }),
    ).toBe(initial);
    const selected = quizReducer(initial, {
      type: "select",
      questionId: id,
      answer: questions[0].correctAnswer,
      now: 1_050,
    });
    const answered = quizReducer(selected, {
      type: "confirm",
      questionId: id,
      now: 1_100,
    });
    expect(answered.score).toBe(300);
    expect(answered.streak).toBe(1);
    expect(answered.results).toHaveLength(1);
    expect(
      quizReducer(answered, { type: "confirm", questionId: id, now: 1_101 }),
    ).toBe(answered);
    const next = quizReducer(answered, {
      type: "next",
      questionId: id,
      now: 2_000,
    });
    expect(next.index).toBe(1);
    expect(next.selected).toBeNull();
    expect(
      quizReducer(next, { type: "next", questionId: id, now: 2_001 }),
    ).toBe(next);
    expect(
      quizReducer(next, { type: "confirm", questionId: id, now: 2_001 }),
    ).toBe(next);
    expect(initial.results).toHaveLength(0);
  });
  it("clears only the active candidate without resetting time or results", () => {
    const questionId = questions[0].id;
    const selected = quizReducer(start(), {
      type: "select",
      questionId,
      answer: questions[0].correctAnswer,
      now: 2_000,
    });
    const cleared = quizReducer(selected, {
      type: "clear",
      questionId,
      now: 3_000,
    });
    expect(cleared.selected).toBeNull();
    expect(cleared.activeSince).toBe(selected.activeSince);
    expect(cleared.elapsedBeforePause).toBe(selected.elapsedBeforePause);
    expect(cleared.score).toBe(selected.score);
    expect(cleared.results).toBe(selected.results);
    expect(remainingQuestionTime(cleared, 3_000)).toBe(43_000);
    expect(
      quizReducer(selected, { type: "clear", questionId: "stale", now: 3_000 }),
    ).toBe(selected);
    const paused = quizReducer(selected, { type: "pause", now: 3_000 });
    expect(quizReducer(paused, { type: "clear", questionId, now: 3_000 })).toBe(
      paused,
    );
    const feedback = quizReducer(selected, {
      type: "confirm",
      questionId,
      now: 3_000,
    });
    expect(
      quizReducer(feedback, { type: "clear", questionId, now: 3_000 }),
    ).toBe(feedback);
  });
  it.each(["confirm", "tick", "skip", "clear"] as const)(
    "late %s becomes one timeout rather than awarding late points",
    (type) => {
      let state = start();
      state = quizReducer(state, {
        type: "select",
        questionId: questions[0].id,
        answer: questions[0].correctAnswer,
        now: 1_001,
      });
      state = quizReducer(state, {
        type,
        questionId: questions[0].id,
        now: 46_000,
      });
      expect(state.results[0]).toMatchObject({
        outcome: "timeout",
        timeSpent: 45_000,
        pointsEarned: 0,
        isCorrect: false,
      });
      expect(
        quizReducer(state, {
          type: "tick",
          questionId: questions[0].id,
          now: 99_000,
        }),
      ).toBe(state);
    },
  );
  it("hidden-time pause is idempotent, freezes time and requires explicit resume", () => {
    let state = quizReducer(start(), { type: "pause", now: 11_000 });
    expect(state.status).toBe("paused");
    expect(remainingQuestionTime(state, 999_000)).toBe(35_000);
    expect(quizReducer(state, { type: "pause", now: 20_000 })).toBe(state);
    expect(
      quizReducer(state, {
        type: "select",
        questionId: questions[0].id,
        answer: questions[0].correctAnswer,
        now: 20_000,
      }),
    ).toBe(state);
    state = quizReducer(state, { type: "resume", now: 101_000 });
    expect(remainingQuestionTime(state, 106_000)).toBe(30_000);
    state = quizReducer(state, {
      type: "select",
      questionId: questions[0].id,
      answer: questions[0].correctAnswer,
      now: 106_000,
    });
    state = quizReducer(state, {
      type: "confirm",
      questionId: questions[0].id,
      now: 106_000,
    });
    expect(state.results[0].timeSpent).toBe(15_000);
    expect(state.results[0].pointsEarned).toBe(267);
  });
  it("pausing at the deadline does not revive an expired question", () => {
    const state = quizReducer(start(), { type: "pause", now: 46_000 });
    expect(state.status).toBe("feedback");
    expect(state.results[0].outcome).toBe("timeout");
  });
  it("misses and skips reset current streak but keep best streak", () => {
    let state = start();
    for (let index = 0; index < 3; index++) {
      const question = questions[index];
      state = quizReducer(state, {
        type: "select",
        questionId: question.id,
        answer:
          index < 2
            ? question.correctAnswer
            : question.choices!.find(
                (choice) => choice !== question.correctAnswer,
              )!,
        now: 1_100 + index * 1_000,
      });
      state = quizReducer(state, {
        type: "confirm",
        questionId: question.id,
        now: 1_200 + index * 1_000,
      });
      state = quizReducer(state, {
        type: "next",
        questionId: question.id,
        now: 1_300 + index * 1_000,
      });
    }
    expect(state.bestStreak).toBe(2);
    expect(state.streak).toBe(0);
    state = quizReducer(state, {
      type: "skip",
      questionId: questions[3].id,
      now: 4_500,
    });
    expect(state.results[3]).toMatchObject({
      outcome: "skipped",
      selectedAnswer: "SKIPPED",
      pointsEarned: 0,
    });
  });
  it("completes after explicit review, produces a valid storage payload and remains terminal", () => {
    let state = start();
    for (const [index, question] of questions.entries()) {
      state = quizReducer(state, {
        type: "select",
        questionId: question.id,
        answer: question.correctAnswer,
        now: 1_100 + index * 1_000,
      });
      state = quizReducer(state, {
        type: "confirm",
        questionId: question.id,
        now: 1_200 + index * 1_000,
      });
      expect(completedSession(state)).toBeNull();
      state = quizReducer(state, {
        type: "next",
        questionId: question.id,
        now: 1_300 + index * 1_000,
      });
    }
    expect(state.status).toBe("completed");
    expect(state.results).toHaveLength(5);
    expect(state.bestStreak).toBe(5);
    expect(sessionDataSchema.safeParse(completedSession(state)).success).toBe(
      true,
    );
    expect(completedSession(state)?.id).toBe("stable-session-id");
    expect(quizReducer(state, { type: "stop", now: 99_000 })).toBe(state);
  });
  it.each(["question", "paused", "feedback"] as const)(
    "stop during %s is terminal and is not counted as a completed game",
    (status) => {
      let state = start();
      if (status === "paused")
        state = quizReducer(state, { type: "pause", now: 1_100 });
      if (status === "feedback")
        state = quizReducer(state, {
          type: "skip",
          questionId: questions[0].id,
          now: 1_100,
        });
      state = quizReducer(state, { type: "stop", now: 1_200 });
      expect(state.status).toBe("stopped");
      expect(completedSession(state)).toBeNull();
      expect(quizReducer(state, { type: "resume", now: 1_300 })).toBe(state);
    },
  );
  it("invalid clocks are ignored and backwards events cannot recover spent time", () => {
    const initial = start();
    expect(
      quizReducer(initial, {
        type: "tick",
        questionId: questions[0].id,
        now: NaN,
      }),
    ).toBe(initial);
    const elapsed = quizReducer(initial, {
      type: "tick",
      questionId: questions[0].id,
      now: 11_000,
    });
    expect(remainingQuestionTime(elapsed, NaN)).toBe(35_000);
    const backwards = quizReducer(elapsed, { type: "pause", now: 2_000 });
    expect(remainingQuestionTime(backwards, 2_000)).toBe(35_000);
  });
  it("find-country accepts canonical IDs rather than ambiguous names or fake codes", () => {
    const config = {
      mode: "find-country",
      difficulty: "easy",
      questionCount: 5,
      seed: "find",
    } as const;
    const generated = generateQuiz(config);
    const state = createQuizState(
      "find-session",
      config,
      generated.questions,
      1_000,
    );
    const id = generated.questions[0].id;
    expect(
      quizReducer(state, {
        type: "select",
        questionId: id,
        answer: "France",
        now: 1_100,
      }),
    ).toBe(state);
    expect(
      quizReducer(state, {
        type: "select",
        questionId: id,
        answer: "ZZZ",
        now: 1_100,
      }),
    ).toBe(state);
    expect(
      quizReducer(state, {
        type: "select",
        questionId: id,
        answer: "FRA",
        now: 1_100,
      }).selected,
    ).toBe("FRA");
  });
  it("refuses incomplete or duplicate question plans", () => {
    expect(() =>
      createQuizState("id", config, questions.slice(0, 4), 1_000),
    ).toThrow();
    expect(() =>
      createQuizState("id", config, Array(5).fill(questions[0]), 1_000),
    ).toThrow();
    expect(() => createQuizState("id", config, questions, Infinity)).toThrow();
  });
});

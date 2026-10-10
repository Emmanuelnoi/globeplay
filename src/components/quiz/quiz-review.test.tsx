import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { generateQuiz } from "@/lib/quiz/question-generator";
import { createQuizState, quizReducer } from "@/lib/quiz/quiz-reducer";
import { useQuizStore, flushQuizWrites } from "@/stores/quiz-store";
import { formatDate } from "@/lib/format-date-time";
import { statsSchema, sessionSchema } from "@/lib/storage/schemas";
import { QuizResults, QuizSavedProgress } from "./quiz-review";
afterEach(async () => {
  cleanup();
  useQuizStore.getState().reset();
  await flushQuizWrites();
});
function completed() {
  const config = {
    mode: "flag-id",
    difficulty: "easy",
    questionCount: 5,
    seed: "review",
  } as const;
  let session = createQuizState(
    "review",
    config,
    generateQuiz(config).questions,
    Date.now(),
  );
  for (const [index, question] of session.questions.entries()) {
    session = quizReducer(session, {
      type: "select",
      questionId: question.id,
      answer:
        index === 0
          ? question.choices!.find(
              (answer) => answer !== question.correctAnswer,
            )!
          : question.correctAnswer,
      now: session.lastEventAt,
    });
    session = quizReducer(session, {
      type: "confirm",
      questionId: question.id,
      now: session.lastEventAt,
    });
    session = quizReducer(session, {
      type: "next",
      questionId: question.id,
      now: session.lastEventAt,
    });
  }
  return session;
}
it("defaults to wrong answers, toggles all questions and keeps globe actions compact", async () => {
  await flushQuizWrites();
  const session = completed();
  useQuizStore.setState({ session, saveStatus: "saved" });
  render(<QuizResults session={session} onReset={() => {}} />);
  expect(
    screen.getByText("Review answers (5)").closest("details"),
  ).not.toHaveAttribute("open");
  fireEvent.click(screen.getByText("Review answers (5)"));
  expect(screen.queryByText("Why this answer?")).not.toBeInTheDocument();
  expect(screen.getAllByRole("listitem")).toHaveLength(1);
  fireEvent.click(screen.getByLabelText("Show all questions"));
  expect(screen.getAllByRole("listitem")).toHaveLength(5);
  fireEvent.click(screen.getByLabelText("Show all questions"));
  expect(screen.getAllByRole("listitem")).toHaveLength(1);
  expect(screen.getByText("Your answer")).toBeVisible();
  expect(screen.getByText("Correct answer")).toBeVisible();
  expect(screen.getByRole("img", { name: "Question 1 flag" })).toBeVisible();
  fireEvent.click(
    screen.getByRole("button", {
      name: `Show ${session.questions[0].metadata.countryName} on globe`,
    }),
  );
  expect(useQuizStore.getState().reviewCountryId).toBe(
    session.questions[0].metadata.countryId,
  );
  await act(async () => {
    fireEvent.click(
      screen.getByRole("button", { name: "Practice my misses (1)" }),
    );
  });
  expect(useQuizStore.getState().session!.questions).toHaveLength(1);
  expect(useQuizStore.getState().session!.configuration.practice).toBe(true);
  expect(useQuizStore.getState().session!.questions[0].concept).toBe(
    session.questions[0].concept,
  );
  expect(useQuizStore.getState().session!.score).toBe(0);
});
it("does not claim a failed save succeeded and requires explicit discard to leave results", async () => {
  await flushQuizWrites();
  const session = completed();
  useQuizStore.setState({ session, saveStatus: "error" });
  render(<QuizResults session={session} onReset={() => {}} />);
  expect(
    screen.getByRole("button", { name: "Choose another quiz" }),
  ).toBeDisabled();
  expect(screen.getByRole("button", { name: "Explore globe" })).toBeDisabled();
  expect(
    screen.getByRole("button", { name: "Continue without saving" }),
  ).toBeEnabled();
  expect(
    screen.getByRole("button", { name: "Practice my misses (1)" }),
  ).toBeDisabled();
});

it("renders personal metric cards and real per-format score bars", () => {
  const empty = {
    gamesPlayed: 0,
    totalScore: 0,
    averageScore: 0,
    bestScore: 0,
    bestStreak: 0,
  };
  const previous = useQuizStore.getState().stats;
  useQuizStore.setState({
    stats: statsSchema.parse({
      schemaVersion: 1,
      id: "user_stats_v1",
      data: {
        version: 1,
        totalGames: 2,
        totalScore: 300,
        averageScore: 150,
        bestScore: 200,
        bestStreak: 2,
        lastUpdated: new Date().toISOString(),
        gamesByMode: {
          "find-country": empty,
          "capital-match": {
            ...empty,
            gamesPlayed: 2,
            totalScore: 300,
            averageScore: 150,
            bestScore: 200,
          },
          "flag-id": empty,
          "facts-guess": empty,
          "explore-learn": empty,
        },
      },
    }),
  });
  try {
    render(<QuizSavedProgress />);
    fireEvent.click(screen.getByRole("button", { name: "View stats" }));
    const list = screen.getByRole("list", {
      name: "Personal statistics by format",
    });
    const row = within(list).getByText("Capital match").closest("li")!;
    expect(row).toHaveTextContent("200");
    expect(row).toHaveTextContent("150");
    expect(within(row).getByRole("meter")).toHaveAttribute("value", "200");
    expect(within(row).getByRole("meter")).toHaveAttribute("max", "200");
  } finally {
    useQuizStore.setState({ stats: previous });
  }
});

it("shows only the newest game and keeps the stats panel open when selecting a country", () => {
  const previous = useQuizStore.getState().history;
  const session = completed();
  const record = (id: string, date: string) =>
    sessionSchema.parse({
      schemaVersion: 1,
      id,
      data: {
        id,
        configuration: session.configuration,
        questions: session.questions,
        results: session.results,
        startTime: date,
        endTime: date,
        finalScore: session.score,
        bestStreak: session.bestStreak,
        completed: true,
      },
    });
  useQuizStore.setState({
    history: [
      record("older", "2026-10-01T00:00:00Z"),
      record("newer", "2026-10-08T00:00:00Z"),
    ],
  });
  try {
    render(<QuizSavedProgress expanded />);
    const latest = screen.getByRole("region", { name: "Last game" });
    expect(latest).toHaveTextContent(formatDate("2026-10-08T00:00:00Z"));
    expect(within(latest).getAllByRole("listitem")).toHaveLength(1);
    expect(
      within(latest).getByLabelText("Show all questions"),
    ).not.toBeChecked();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    fireEvent.click(
      within(latest).getByRole("button", { name: /^Show .* on globe$/ }),
    );
    expect(useQuizStore.getState().reviewCountryId).toBe(
      session.questions[0].metadata.countryId,
    );
    expect(screen.getByRole("region", { name: "View stats" })).toBeVisible();
    fireEvent.click(within(latest).getByLabelText("Show all questions"));
    expect(within(latest).getAllByRole("listitem")).toHaveLength(5);
  } finally {
    useQuizStore.setState({ history: previous });
  }
});

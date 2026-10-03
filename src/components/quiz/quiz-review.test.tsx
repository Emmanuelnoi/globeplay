import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { generateQuiz } from "@/lib/quiz/question-generator";
import { createQuizState, quizReducer } from "@/lib/quiz/quiz-reducer";
import { useQuizStore, flushQuizWrites } from "@/stores/quiz-store";
import { QuizResults } from "./quiz-review";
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
it("reviews answers with explanations, missed concepts and globe actions without another overlay", async () => {
  await flushQuizWrites();
  const session = completed();
  useQuizStore.setState({ session, saveStatus: "saved" });
  render(<QuizResults session={session} onReset={() => {}} />);
  expect(
    screen.getByText("Review answers (5)").closest("details"),
  ).toHaveAttribute("open");
  expect(screen.getByText(session.questions[0].explanation)).toBeVisible();
  fireEvent.click(screen.getByLabelText("Show only missed questions"));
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
  expect(
    screen.getByRole("button", { name: "Continue without saving" }),
  ).toBeEnabled();
  expect(
    screen.getByRole("button", { name: "Practice my misses (1)" }),
  ).toBeDisabled();
});

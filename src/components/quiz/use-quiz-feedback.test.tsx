import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  createQuizState,
  quizReducer,
  type QuizEvent,
} from "@/lib/quiz/quiz-reducer";
import { generateQuiz } from "@/lib/quiz/question-generator";
import { useQuizStore } from "@/stores/quiz-store";
import { usePreferencesStore } from "@/stores/preferences-store";
import { useWorkspaceStore } from "@/stores/workspace-store";
import { useQuizFeedback } from "./use-quiz-feedback";

const configuration = {
  mode: "capital-match",
  difficulty: "easy",
  questionCount: 5,
  seed: "feedback",
} as const;
const original = useQuizStore.getState();
const dispatch = vi.fn((event: QuizEvent) => {
  const session = useQuizStore.getState().session;
  if (session) useQuizStore.setState({ session: quizReducer(session, event) });
});
let hidden = false;
function send(type: "skip" | "next") {
  act(() => {
    const session = useQuizStore.getState().session!;
    dispatch({
      type,
      questionId: session.questions[session.index].id,
      now: Date.now(),
    });
  });
}
function answerCorrectly() {
  act(() => {
    const session = useQuizStore.getState().session!;
    const question = session.questions[session.index];
    dispatch({
      type: "select",
      questionId: question.id,
      answer: question.correctAnswer,
      now: Date.now(),
    });
    dispatch({ type: "confirm", questionId: question.id, now: Date.now() });
  });
}
function advance(milliseconds: number) {
  act(() => vi.advanceTimersByTime(milliseconds));
}
beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(100_000);
  hidden = false;
  vi.spyOn(document, "hidden", "get").mockImplementation(() => hidden);
  dispatch.mockClear();
  usePreferencesStore.setState({ collapsed: {} });
  useWorkspaceStore.setState({ activeMode: "quiz" });
  useQuizStore.setState({
    session: createQuizState(
      "feedback-run",
      configuration,
      generateQuiz(configuration).questions,
      Date.now(),
    ),
    saveStatus: "saved",
    saveError: "",
    dispatch,
  });
});
afterEach(() => {
  cleanup();
  useQuizStore.setState(original, true);
  vi.useRealTimers();
  vi.restoreAllMocks();
});
it("advances an observed answer once after two visible seconds", () => {
  renderHook(() => useQuizFeedback(true));
  answerCorrectly();
  advance(1_999);
  expect(useQuizStore.getState().session!.status).toBe("feedback");
  advance(1);
  expect(useQuizStore.getState().session!.index).toBe(1);
  expect(
    dispatch.mock.calls.filter(([event]) => event.type === "next"),
  ).toHaveLength(1);
  advance(5_000);
  expect(useQuizStore.getState().session!.index).toBe(1);
});
it("manual Next cancels the old deadline without advancing a newer question twice", () => {
  renderHook(() => useQuizFeedback(true));
  answerCorrectly();
  advance(1_000);
  send("next");
  answerCorrectly();
  advance(1_000);
  expect(useQuizStore.getState().session!.index).toBe(1);
  advance(1_000);
  expect(useQuizStore.getState().session!.index).toBe(2);
});
it("turning Auto-next off cancels feedback, and explicit re-enabling starts a fresh delay", () => {
  const { result } = renderHook(() => useQuizFeedback(true));
  answerCorrectly();
  advance(1_000);
  act(() => result.current.setAutoNext(false));
  advance(3_000);
  expect(useQuizStore.getState().session!.index).toBe(0);
  act(() => result.current.setAutoNext(true));
  advance(1_999);
  expect(useQuizStore.getState().session!.index).toBe(0);
  advance(1);
  expect(useQuizStore.getState().session!.index).toBe(1);
});
it("a missed answer waits for the learner until they ask to move on", () => {
  const { result } = renderHook(() => useQuizFeedback(true));
  send("skip");
  advance(10_000);
  expect(useQuizStore.getState().session!.index).toBe(0);
  expect(result.current.autoNext).toBe(true);
  act(() => result.current.setAutoNext(false));
  act(() => result.current.setAutoNext(true));
  advance(2_000);
  expect(useQuizStore.getState().session!.index).toBe(1);
  answerCorrectly();
  advance(2_000);
  expect(useQuizStore.getState().session!.index).toBe(2);
});
it.each(["hidden", "collapsed", "mode", "save error"] as const)(
  "%s cancels feedback and returning does not silently restart it",
  (reason) => {
    const { result } = renderHook(() => useQuizFeedback(true));
    answerCorrectly();
    advance(500);
    act(() => {
      if (reason === "hidden") {
        hidden = true;
        document.dispatchEvent(new Event("visibilitychange"));
      }
      if (reason === "collapsed")
        usePreferencesStore.setState({ collapsed: { quiz: true } });
      if (reason === "mode")
        useWorkspaceStore.setState({ activeMode: "explore" });
      if (reason === "save error")
        useQuizStore.setState({ saveStatus: "error" });
    });
    advance(3_000);
    expect(useQuizStore.getState().session!.index).toBe(0);
    act(() => {
      hidden = false;
      document.dispatchEvent(new Event("visibilitychange"));
      usePreferencesStore.setState({ collapsed: {} });
      useWorkspaceStore.setState({ activeMode: "quiz" });
      useQuizStore.setState({ saveStatus: "saved" });
    });
    advance(3_000);
    expect(result.current.autoNext).toBe(false);
    expect(useQuizStore.getState().session!.index).toBe(0);
  },
);
it("recovered feedback is manual, including feedback arriving after mount", () => {
  send("skip");
  const first = renderHook(() => useQuizFeedback(true));
  expect(first.result.current.autoNext).toBe(false);
  advance(3_000);
  expect(useQuizStore.getState().session!.index).toBe(0);
  first.unmount();
  const recovered = useQuizStore.getState().session!;
  useQuizStore.setState({ session: null });
  const second = renderHook(() => useQuizFeedback(true));
  act(() => useQuizStore.setState({ session: recovered }));
  advance(3_000);
  expect(second.result.current.autoNext).toBe(false);
  expect(useQuizStore.getState().session!.index).toBe(0);
});
it("old feedback cannot advance a replacement run or survive unmount", () => {
  const view = renderHook(() => useQuizFeedback(true));
  send("skip");
  const old = useQuizStore.getState().session!;
  act(() =>
    useQuizStore.setState({ session: { ...old, sessionId: "replacement" } }),
  );
  advance(3_000);
  expect(useQuizStore.getState().session!.index).toBe(0);
  act(() => view.result.current.setAutoNext(true));
  view.unmount();
  advance(3_000);
  expect(useQuizStore.getState().session!.index).toBe(0);
});
it("final feedback completes through the ordinary next reducer event", () => {
  for (let index = 0; index < 4; index++) {
    send("skip");
    send("next");
  }
  renderHook(() => useQuizFeedback(true));
  answerCorrectly();
  advance(2_000);
  expect(useQuizStore.getState().session!.status).toBe("completed");
  expect(useQuizStore.getState().session!.results).toHaveLength(5);
});

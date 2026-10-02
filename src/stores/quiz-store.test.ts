import { beforeEach, expect, it } from "vitest";
import { useQuizStore } from "./quiz-store";
import { useWorkspaceStore } from "./workspace-store";
const config = {
  mode: "capital-match",
  difficulty: "easy",
  questionCount: 5,
  seed: "store",
} as const;
beforeEach(() => {
  useQuizStore.getState().reset();
  useQuizStore.setState({ recent: {} });
  useWorkspaceStore.setState({ activeMode: "quiz" });
});
it("serializes starts, protects active sessions and confirms answers exactly once", async () => {
  await Promise.all([
    useQuizStore.getState().start(config),
    useQuizStore.getState().start(config),
  ]);
  const session = useQuizStore.getState().session!;
  expect(session.status).toBe("question");
  await useQuizStore.getState().start({ ...config, seed: "other" });
  expect(useQuizStore.getState().session).toBe(session);
  const question = session.questions[0];
  const dispatch = useQuizStore.getState().dispatch;
  dispatch({
    type: "select",
    questionId: question.id,
    answer: question.correctAnswer,
    now: session.startedAt,
  });
  dispatch({
    type: "confirm",
    questionId: question.id,
    now: session.startedAt,
  });
  dispatch({
    type: "confirm",
    questionId: question.id,
    now: session.startedAt,
  });
  expect(useQuizStore.getState().session!.results).toHaveLength(1);
});
it("reset cancels a pending dynamic start without losing prior recent history", async () => {
  const pending = useQuizStore.getState().start(config);
  useQuizStore.getState().reset();
  await pending;
  expect(useQuizStore.getState().session).toBeNull();
  expect(useQuizStore.getState().starting).toBe(false);
  await useQuizStore.getState().start(config);
  const recent = useQuizStore.getState().recent;
  useQuizStore.getState().reset();
  expect(useQuizStore.getState().recent).toBe(recent);
});
it("late setup completion in another mode starts paused rather than expiring unseen", async () => {
  const pending = useQuizStore.getState().start(config);
  useWorkspaceStore.setState({ activeMode: "explore" });
  await pending;
  expect(useQuizStore.getState().session!.status).toBe("paused");
});
it("bad generation leaves exploration usable and permits retry", async () => {
  await useQuizStore.getState().start({ ...config, seed: "" });
  expect(useQuizStore.getState().error).toMatch(/Could not prepare/);
  expect(useQuizStore.getState().session).toBeNull();
  await useQuizStore.getState().start(config);
  expect(useQuizStore.getState().error).toBe("");
  expect(useQuizStore.getState().session).not.toBeNull();
});

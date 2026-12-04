import {
  act,
  fireEvent,
  render,
  renderHook,
  screen,
  cleanup,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { existsSync } from "node:fs";
import { COUNTRY_CATALOG } from "@/lib/countries/country-catalog";
import { useQuizStore, flushQuizWrites } from "@/stores/quiz-store";
import { useWorkspaceStore } from "@/stores/workspace-store";
import { usePreferencesStore } from "@/stores/preferences-store";
import { QuizWorkbench } from "./quiz-workbench";
import { useQuizRuntime } from "./use-quiz-runtime";
const config = {
  mode: "capital-match",
  difficulty: "easy",
  questionCount: 5,
  seed: "ui",
} as const;
beforeEach(() => {
  useQuizStore.getState().reset();
  useQuizStore.setState({ recent: {} });
  useWorkspaceStore.setState({ activeMode: "quiz" });
  usePreferencesStore.setState({ collapsed: {} });
});
afterEach(() => {
  cleanup();
  useQuizStore.getState().reset();
  vi.useRealTimers();
  vi.restoreAllMocks();
});
it("exposes four formats, three difficulties and four counts, then starts without auto-confirming", async () => {
  render(<QuizWorkbench />);
  expect(
    within(
      screen.getByRole("group", { name: "Choose a geography skill" }),
    ).getAllByRole("radio"),
  ).toHaveLength(4);
  expect(
    within(screen.getByLabelText("Quiz format")).getAllByRole("option"),
  ).toHaveLength(4);
  fireEvent.change(screen.getByLabelText("Quiz format"), {
    target: { value: "flag-id" },
  });
  expect(
    screen.getByRole("radio", { name: "Flag identification" }),
  ).toBeChecked();
  fireEvent.change(screen.getByLabelText("Quiz difficulty"), {
    target: { value: "hard" },
  });
  expect(screen.getByRole("radio", { name: "Hard" })).toBeChecked();
  fireEvent.click(screen.getByRole("radio", { name: "Easy" }));
  expect(screen.getByLabelText("Quiz difficulty")).toHaveValue("easy");
  expect(
    within(screen.getByRole("group", { name: "Difficulty" })).getAllByRole(
      "radio",
    ),
  ).toHaveLength(3);
  expect(
    screen.getByRole("slider", { name: "Question count" }),
  ).toHaveAttribute("min", "5");
  expect(
    screen.getByRole("slider", { name: "Question count" }),
  ).toHaveAttribute("max", "20");
  expect(
    screen.getByRole("slider", { name: "Question count" }),
  ).toHaveAttribute("step", "5");
  const format = screen.getByRole("radio", { name: "Capital match" });
  expect(format).toHaveAccessibleDescription("Connect countries and capitals");
  fireEvent.click(format);
  expect(format).toBeChecked();
  expect(screen.getByLabelText("Quiz format")).toHaveValue("capital-match");
  fireEvent.change(screen.getByLabelText("Question count"), {
    target: { value: "5" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Start quiz" }));
  const confirm = await screen.findByRole("button", { name: "Confirm answer" });
  const radio = within(
    screen.getByRole("group", {
      name: useQuizStore.getState().session!.questions[0].prompt,
    }),
  ).getAllByRole("radio")[0];
  expect(confirm).toBeDisabled();
  fireEvent.click(radio);
  expect(useQuizStore.getState().session!.results).toHaveLength(0);
  expect(screen.getByRole("button", { name: "Confirm answer" })).toBeEnabled();
  fireEvent.click(screen.getByText("More actions", { exact: true }));
  fireEvent.click(screen.getByRole("button", { name: "Clear answer" }));
  expect(useQuizStore.getState().session!.selected).toBeNull();
  expect(confirm).toBeDisabled();
  fireEvent.click(radio);
  fireEvent.click(screen.getByRole("button", { name: "Confirm answer" }));
  expect(useQuizStore.getState().session!.results).toHaveLength(1);
  expect(screen.getByRole("button", { name: "Next question" })).toBeVisible();
  expect(
    screen.getByText(useQuizStore.getState().session!.questions[0].explanation),
  ).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Next question" }));
  expect(useQuizStore.getState().session!.status).toBe("question");
});
it("search selections do not overwrite Explore selections and require separate confirmation", async () => {
  await useQuizStore.getState().start({ ...config, mode: "find-country" });
  render(<QuizWorkbench />);
  fireEvent.change(screen.getByLabelText("Choose a country by name"), {
    target: { value: "France" },
  });
  fireEvent.keyDown(screen.getByLabelText("Choose a country by name"), {
    key: "Enter",
  });
  expect(screen.getByText("Selected: France")).toBeVisible();
  expect(useQuizStore.getState().session!.results).toHaveLength(0);
});
it("collapse and switching away pause active time; explicit resume and manual Next are safe", async () => {
  vi.useFakeTimers();
  vi.setSystemTime(100_000);
  await useQuizStore.getState().start(config);
  const { rerender, unmount } = renderHook(
    ({ visible }) => useQuizRuntime(visible),
    { initialProps: { visible: true } },
  );
  act(() => vi.advanceTimersByTime(1_000));
  rerender({ visible: false });
  const paused = useQuizStore.getState().session!;
  expect(paused.status).toBe("paused");
  act(() => vi.advanceTimersByTime(50_000));
  expect(useQuizStore.getState().session).toBe(paused);
  rerender({ visible: true });
  expect(useQuizStore.getState().session!.status).toBe("paused");
  act(() =>
    useQuizStore.getState().dispatch({ type: "resume", now: Date.now() }),
  );
  act(() => vi.advanceTimersByTime(250));
  expect(useQuizStore.getState().session!.status).toBe("question");
  unmount();
  expect(useQuizStore.getState().session!.status).toBe("paused");
});
it("hidden documents pause without silently resuming on visibility return", async () => {
  const hidden = vi.spyOn(document, "hidden", "get").mockReturnValue(false);
  await useQuizStore.getState().start(config);
  renderHook(() => useQuizRuntime(true));
  hidden.mockReturnValue(true);
  act(() => document.dispatchEvent(new Event("visibilitychange")));
  expect(useQuizStore.getState().session!.status).toBe("paused");
  hidden.mockReturnValue(false);
  act(() => document.dispatchEvent(new Event("visibilitychange")));
  expect(useQuizStore.getState().session!.status).toBe("paused");
});
it("timeout stays in feedback until Next and terminal results never claim to be saved", async () => {
  vi.useFakeTimers();
  vi.setSystemTime(100_000);
  await useQuizStore.getState().start(config);
  render(<QuizWorkbench />);
  fireEvent.click(screen.getByRole("checkbox", { name: "Auto-next" }));
  act(() => vi.advanceTimersByTime(50_000));
  expect(
    screen.getByText("Ten seconds or less remaining."),
  ).toBeInTheDocument();
  act(() => vi.advanceTimersByTime(10_000));
  expect(screen.getByText("Time’s up")).toBeVisible();
  act(() => vi.advanceTimersByTime(10_000));
  expect(useQuizStore.getState().session!.index).toBe(0);
  await act(async () => {
    await flushQuizWrites();
  });
  expect(
    screen.getByText(/Quiz could not save|Quiz storage unavailable/),
  ).toBeVisible();
});
it("stop confirmation pauses and cancellation resumes; confirmed stop is not completion", async () => {
  await useQuizStore.getState().start(config);
  render(<QuizWorkbench />);
  fireEvent.click(screen.getByText("More actions", { exact: true }));
  fireEvent.click(screen.getByRole("button", { name: "Stop quiz" }));
  expect(useQuizStore.getState().session!.status).toBe("paused");
  fireEvent.click(screen.getByRole("button", { name: "Keep playing" }));
  expect(useQuizStore.getState().session!.status).toBe("question");
  fireEvent.click(screen.getByText("More actions", { exact: true }));
  fireEvent.click(screen.getByRole("button", { name: "Stop quiz" }));
  fireEvent.click(screen.getByRole("button", { name: "Yes, stop quiz" }));
  expect(screen.getByRole("heading", { name: "Quiz stopped" })).toBeVisible();
  expect(useQuizStore.getState().session!.status).toBe("stopped");
});
it("stop confirmation replaces the feedback footer and cancellation restores one footer", async () => {
  await useQuizStore.getState().start(config);
  const { container } = render(<QuizWorkbench />);
  const autoNext = screen.getByRole("checkbox", {
    name: "Auto-next",
  }) as HTMLInputElement;
  if (autoNext.checked) fireEvent.click(autoNext);
  fireEvent.click(screen.getByText("More actions", { exact: true }));
  fireEvent.click(screen.getByRole("button", { name: "Skip question" }));
  expect(useQuizStore.getState().session!.status).toBe("feedback");
  expect(container.querySelectorAll(".workbench-action-host")).toHaveLength(1);
  fireEvent.click(screen.getByRole("button", { name: "Stop quiz" }));
  expect(
    screen.getByRole("group", { name: "Confirm stopping quiz" }),
  ).toBeVisible();
  expect(screen.queryByRole("button", { name: "Next question" })).toBeNull();
  expect(container.querySelectorAll(".workbench-action-host")).toHaveLength(1);
  fireEvent.click(screen.getByRole("button", { name: "Keep playing" }));
  expect(screen.getByRole("button", { name: "Next question" })).toBeVisible();
  expect(container.querySelectorAll(".workbench-action-host")).toHaveLength(1);
});
it("every canonical flag has a packaged asset, with no country-name answer leak in its alt text", async () => {
  for (const country of COUNTRY_CATALOG)
    expect(existsSync(`public/flags/${country.alpha2.toLowerCase()}.svg`)).toBe(
      true,
    );
  await useQuizStore.getState().start({ ...config, mode: "flag-id" });
  render(<QuizWorkbench />);
  expect(screen.getByRole("img", { name: "Flag to identify" })).toHaveAttribute(
    "src",
    expect.stringMatching(/^\/flags\/[a-z]{2}\.svg$/),
  );
});

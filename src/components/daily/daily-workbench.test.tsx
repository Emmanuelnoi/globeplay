import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import { DailyWorkbench } from "./daily-workbench";
import { generateDailyChallenge } from "@/lib/daily/challenge";
import {
  startDailyJourney,
  submitDailyAnswer,
  continueDailyJourney,
  revealDailyHint,
} from "@/lib/daily/journey";
import { useExpeditionRouteStore } from "@/stores/expedition-route-store";
import { usePreferencesStore } from "@/stores/preferences-store";
import { TaskControls } from "@/components/expeditions/task-controls";

const mocks = vi.hoisted(() => ({
  load: vi.fn(),
  save: vi.fn(),
  list: vi.fn(),
}));
vi.mock("@/lib/daily/progress-repository", () => ({
  loadDailyProgress: mocks.load,
  saveDailyProgress: mocks.save,
  listDailyProgress: mocks.list,
}));
const date = "2026-10-04";
const challenge = generateDailyChallenge(date);
const props = () => ({
  owner: "device",
  date,
  onBack: vi.fn(),
  onOpenDate: vi.fn(),
});
beforeEach(() => {
  mocks.load.mockReset().mockResolvedValue({ status: "empty" });
  mocks.list.mockReset().mockResolvedValue([]);
  mocks.save
    .mockReset()
    .mockImplementation(async (_owner, _challenge, journey, options) => ({
      status: "ready",
      record: {
        revision: options.expectedRevision + 1,
        runId: options.runId,
        journey,
        activeMilliseconds: options.activeMilliseconds,
      },
    }));
  useExpeditionRouteStore.setState({
    active: false,
    unsaved: false,
    route: null,
    candidateCountryId: null,
  });
  usePreferencesStore.setState({ collapsed: {} });
});
async function start() {
  fireEvent.click(
    await screen.findByRole("button", { name: "Start daily challenge" }),
  );
  await screen.findByLabelText("Find a country");
  await waitFor(() =>
    expect(useExpeditionRouteStore.getState().picking).toBe(true),
  );
  expect(useExpeditionRouteStore.getState().route).toBeNull();
}
function selectCountry(id: string) {
  act(() =>
    window.dispatchEvent(
      new CustomEvent("globeplay:expedition-country-selected", {
        detail: { countryId: id },
      }),
    ),
  );
}

it("rejects invalid and future dated URLs without reading or starting a challenge", () => {
  const p = props();
  const view = render(<DailyWorkbench {...p} date="2026-02-30" />);
  expect(screen.getByRole("alert")).toHaveTextContent("valid UTC date");
  expect(mocks.load).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Back to expeditions" }));
  expect(p.onBack).toHaveBeenCalledOnce();
  view.rerender(<DailyWorkbench {...p} date="9999-01-01" />);
  expect(screen.getByRole("alert")).toHaveTextContent(
    "Future daily challenges",
  );
  expect(mocks.load).not.toHaveBeenCalled();
});

it("retains a failed initial save and synchronously blocks navigation and unload until retry", async () => {
  const p = props();
  render(<DailyWorkbench {...p} />);
  mocks.save.mockRejectedValueOnce(new Error("Storage denied"));
  fireEvent.click(
    await screen.findByRole("button", { name: "Start daily challenge" }),
  );
  expect(useExpeditionRouteStore.getState().unsaved).toBe(true);
  await screen.findByRole("button", { name: "Retry daily save" });
  expect(
    screen.getByRole("button", { name: "Start daily challenge" }),
  ).toBeDisabled();
  fireEvent.click(screen.getByRole("button", { name: "Back to expeditions" }));
  expect(p.onBack).not.toHaveBeenCalled();
  const unload = new Event("beforeunload", { cancelable: true });
  window.dispatchEvent(unload);
  expect(unload.defaultPrevented).toBe(true);
  fireEvent.click(screen.getByRole("button", { name: "Retry daily save" }));
  await screen.findByLabelText("Find a country");
  expect(useExpeditionRouteStore.getState().unsaved).toBe(false);
  expect(mocks.save.mock.calls[1][3].runId).toBe(
    mocks.save.mock.calls[0][3].runId,
  );
});

it("keeps hints and feedback durable and focuses their content rather than the dock heading", async () => {
  render(<DailyWorkbench {...props()} />);
  await start();
  fireEvent.click(screen.getByRole("button", { name: /Show hint/ }));
  const hint = await screen.findByText(challenge.stages[0].task.hints[0].text);
  await waitFor(() => expect(hint).toHaveFocus());
  const task = challenge.stages[0].task;
  if (task.type !== "locate-country") throw new Error("Locate stage required");
  selectCountry(task.answerCountryId);
  fireEvent.click(screen.getByRole("button", { name: "Confirm daily answer" }));
  const feedback = await screen.findByRole("heading", {
    name: "Correct · 80 points",
  });
  await waitFor(() => expect(feedback).toHaveFocus());
  await waitFor(() =>
    expect(useExpeditionRouteStore.getState().route?.stops).toHaveLength(1),
  );
  expect(mocks.save.mock.calls.at(-1)![2].checkpoint.phase).toBe("feedback");
  expect(
    mocks.save.mock.calls.at(-1)![2].checkpoint.attempts[0].hintIndices,
  ).toEqual([0]);
});

it("restores feedback without repeating the answer or charging its hint again", async () => {
  const task = challenge.stages[0].task;
  if (task.type !== "locate-country") throw new Error("Locate stage required");
  const hinted = revealDailyHint(
    challenge,
    startDailyJourney(challenge, "device"),
    0,
  );
  const journey = submitDailyAnswer(challenge, hinted, task.answerCountryId);
  mocks.load.mockResolvedValue({
    status: "ready",
    record: { revision: 3, runId: "run", journey, activeMilliseconds: 1300 },
  });
  render(<DailyWorkbench {...props()} />);
  await screen.findByRole("heading", { name: "Correct · 80 points" });
  expect(
    screen.queryByRole("button", { name: /Show hint/ }),
  ).not.toBeInTheDocument();
  expect(mocks.save).not.toHaveBeenCalled();
  fireEvent.click(
    screen.getByRole("button", { name: "Continue to next stage" }),
  );
  await screen.findByRole("button", { name: "Confirm daily answer" });
  expect(mocks.save.mock.calls[0][2].checkpoint.attempts).toHaveLength(1);
});

it("discloses CAS discard and never retries a conflict by overwriting the saved revision", async () => {
  render(<DailyWorkbench {...props()} />);
  await start();
  mocks.save.mockResolvedValueOnce({ status: "conflict" });
  fireEvent.click(screen.getByRole("button", { name: /Show hint/ }));
  await screen.findByRole("button", {
    name: "Discard unsaved answer and reload daily progress",
  });
  expect(
    screen.queryByRole("button", { name: "Retry daily save" }),
  ).not.toBeInTheDocument();
  expect(useExpeditionRouteStore.getState().unsaved).toBe(true);
  fireEvent.click(
    screen.getByRole("button", {
      name: "Discard unsaved answer and reload daily progress",
    }),
  );
  await screen.findByRole("button", { name: "Start daily challenge" });
  expect(useExpeditionRouteStore.getState().unsaved).toBe(false);
  expect(mocks.save).toHaveBeenCalledTimes(2);
});

it("reports history refresh failure accurately after a successful checkpoint", async () => {
  render(<DailyWorkbench {...props()} />);
  await screen.findByRole("button", { name: "Start daily challenge" });
  mocks.list.mockRejectedValueOnce(new Error("History blocked"));
  fireEvent.click(
    screen.getByRole("button", { name: "Start daily challenge" }),
  );
  await screen.findByText(/checkpoint is saved, but history could not refresh/);
  expect(useExpeditionRouteStore.getState().unsaved).toBe(false);
  expect(
    screen.queryByRole("button", { name: "Retry daily save" }),
  ).not.toBeInTheDocument();
});

it("flushes the current checkpoint before Save & exit and does not leave on save failure", async () => {
  const p = props();
  render(<DailyWorkbench {...p} />);
  await start();
  mocks.save.mockRejectedValueOnce(new Error("Denied"));
  fireEvent.click(screen.getByRole("button", { name: "Save & exit" }));
  await screen.findByRole("button", { name: "Retry daily save" });
  expect(p.onBack).not.toHaveBeenCalled();
  expect(mocks.save.mock.calls[1][2].checkpoint.phase).toBe("answering");
  fireEvent.click(screen.getByRole("button", { name: "Retry daily save" }));
  await waitFor(() =>
    expect(useExpeditionRouteStore.getState().unsaved).toBe(false),
  );
  fireEvent.click(screen.getByRole("button", { name: "Save & exit" }));
  await waitFor(() => expect(p.onBack).toHaveBeenCalledOnce());
});

it("preserves deterministic authored option order when requested and disables candidate controls during saves", () => {
  const task = challenge.stages[1].task;
  if (task.type !== "compare-insight")
    throw new Error("Compare stage required");
  const onChange = vi.fn();
  render(
    <TaskControls
      task={task}
      answer=""
      onChange={onChange}
      preserveOptionOrder
      disabled
    />,
  );
  const radios = screen.getAllByRole("radio");
  expect(radios.map((radio) => radio.closest("label")?.textContent)).toEqual(
    task.options.map((option) => option.label),
  );
  radios.forEach((radio) => expect(radio).toBeDisabled());
});

it("preserves an unknown saved version and disables corrupt-record restarts", async () => {
  mocks.load.mockResolvedValue({ status: "incompatible" });
  const view = render(<DailyWorkbench {...props()} />);
  await screen.findByText(/different saved version of this date is preserved/);
  expect(
    screen.getByRole("button", { name: "Start this daily version separately" }),
  ).toBeEnabled();
  expect(mocks.save).not.toHaveBeenCalled();
  view.unmount();
  mocks.load.mockResolvedValue({ status: "invalid" });
  render(<DailyWorkbench {...props()} />);
  await screen.findByText(/preserved and cannot be overwritten/);
  expect(
    screen.getByRole("button", { name: "Start daily challenge" }),
  ).toBeDisabled();
  expect(mocks.save).not.toHaveBeenCalled();
});

it("keeps the dated local result and review when result download fails", async () => {
  let journey = startDailyJourney(challenge, "device");
  for (const stage of challenge.stages) {
    const task = stage.task;
    const answer =
      task.type === "locate-country"
        ? task.answerCountryId
        : task.type === "compare-insight" || task.type === "route-clue"
          ? task.answerId
          : "";
    journey = continueDailyJourney(
      challenge,
      submitDailyAnswer(challenge, journey, answer),
    );
  }
  mocks.load.mockResolvedValue({
    status: "ready",
    record: {
      revision: 7,
      runId: "complete",
      journey,
      activeMilliseconds: 7000,
      best: { score: 300, correctAnswers: 3, activeMilliseconds: 7000 },
    },
  });
  render(<DailyWorkbench {...props()} />);
  const heading = await screen.findByRole("heading", {
    name: "Daily challenge complete",
  });
  await waitFor(() => expect(heading).toHaveFocus());
  expect(
    screen.getByText("Local result only. No ranked score or automatic upload."),
  ).toBeInTheDocument();
  // Force the failure; the test environment may provide a working implementation.
  const original = Object.getOwnPropertyDescriptor(URL, "createObjectURL");
  Object.defineProperty(URL, "createObjectURL", {
    configurable: true,
    value: () => {
      throw new Error("Blob URLs unavailable");
    },
  });
  try {
    fireEvent.click(screen.getByRole("button", { name: "Download result" }));
    await screen.findByRole("alert");
  } finally {
    if (original) Object.defineProperty(URL, "createObjectURL", original);
    else Reflect.deleteProperty(URL, "createObjectURL");
  }
  expect(screen.getByRole("alert")).toHaveTextContent(
    "Your saved challenge is unchanged",
  );
  expect(
    screen.getAllByText(/Stage [123] · Correct · 100 points/),
  ).toHaveLength(3);
  expect(mocks.save).not.toHaveBeenCalled();
});

it("does not reveal the route clue's exact destination until feedback", async () => {
  let journey = startDailyJourney(challenge, "device");
  for (const stage of challenge.stages.slice(0, 2)) {
    const task = stage.task;
    const answer =
      task.type === "locate-country"
        ? task.answerCountryId
        : task.type === "compare-insight"
          ? task.answerId
          : "";
    journey = continueDailyJourney(
      challenge,
      submitDailyAnswer(challenge, journey, answer),
    );
  }
  mocks.load.mockResolvedValue({
    status: "ready",
    record: { revision: 5, runId: "clue", journey, activeMilliseconds: 5000 },
  });
  render(<DailyWorkbench {...props()} />);
  await screen.findByRole("button", { name: "Confirm daily answer" });
  await waitFor(() => {
    expect(useExpeditionRouteStore.getState().route?.stops).toHaveLength(2);
    expect(useExpeditionRouteStore.getState().route?.currentStopId).toBeNull();
  });
  const task = challenge.stages[2].task;
  if (task.type !== "route-clue") throw new Error("Route stage required");
  const correct = task.options.find((option) => option.id === task.answerId)!;
  fireEvent.click(screen.getByRole("radio", { name: correct.label }));
  fireEvent.click(screen.getByRole("button", { name: "Confirm daily answer" }));
  await screen.findByRole("heading", { name: "Correct · 100 points" });
  await waitFor(() => {
    expect(useExpeditionRouteStore.getState().route?.stops).toHaveLength(3);
    expect(useExpeditionRouteStore.getState().route?.currentStopId).toBe(
      challenge.stages[2].id,
    );
  });
});

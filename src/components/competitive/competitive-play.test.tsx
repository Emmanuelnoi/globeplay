import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { CompetitivePlay } from "./competitive-play";
import {
  initialRankedDailyCheckpoint,
  rankedDailyRunView,
} from "@/lib/rankings/daily-acceptance";
import { useExpeditionRouteStore } from "@/stores/expedition-route-store";
const mocks = vi.hoisted(() => ({
  actor: "00000000-0000-4000-8000-000000000001",
}));
vi.mock("@/components/account/use-account", () => ({
  useAccount: () => ({
    status: "ready",
    user: mocks.actor ? { id: mocks.actor } : null,
  }),
}));
const initialActor = "00000000-0000-4000-8000-000000000001";
const fixture = () => {
  const date = new Date().toISOString().slice(0, 10);
  return rankedDailyRunView({
    id: "00000000-0000-4000-8000-000000000002",
    ownerId: initialActor,
    date,
    revision: 1,
    checkpoint: initialRankedDailyCheckpoint(initialActor, date),
  });
};
const status = { daily: true, quiz: true, rankings: false, signedIn: true };
beforeEach(() => {
  mocks.actor = initialActor;
  sessionStorage.clear();
  useExpeditionRouteStore.getState().setProgressState(false, false);
});
afterEach(() => vi.unstubAllGlobals());
it("keeps consent unchecked and never issues or uploads local history automatically", async () => {
  const fetcher = vi
    .fn()
    .mockResolvedValue(new Response(JSON.stringify(status)));
  vi.stubGlobal("fetch", fetcher);
  render(<CompetitivePlay kind="daily" onExit={() => {}} />);
  const consent = await screen.findByRole("checkbox");
  expect(consent).not.toBeChecked();
  expect(
    screen.getByRole("button", { name: "Start ranked Daily" }),
  ).toBeDisabled();
  expect(
    fetcher.mock.calls.every((call) => call[0] === "/api/competitive-status"),
  ).toBe(true);
});
it("issues with explicit actor consent and retains exact payload for failure retry", async () => {
  const bodies: string[] = [];
  const fetcher = vi.fn(async (url: string, options?: RequestInit) => {
    if (url === "/api/competitive-status")
      return new Response(JSON.stringify(status));
    bodies.push(options!.body as string);
    return bodies.length === 1
      ? new Response("{}", { status: 503 })
      : new Response(
          JSON.stringify({ source: "server-daily-v1", run: fixture() }),
        );
  });
  vi.stubGlobal("fetch", fetcher);
  render(<CompetitivePlay kind="daily" onExit={() => {}} />);
  fireEvent.click(await screen.findByRole("checkbox"));
  fireEvent.click(screen.getByRole("button", { name: "Start ranked Daily" }));
  fireEvent.click(
    await screen.findByRole("button", { name: "Retry exact ranked request" }),
  );
  expect(
    await screen.findByRole("button", { name: "Confirm ranked answer" }),
  ).toBeDisabled();
  expect(bodies[0]).toBe(bodies[1]);
  expect(JSON.parse(bodies[0])).toEqual({
    operation: "issue",
    consent: true,
    expectedUserId: initialActor,
  });
  expect(useExpeditionRouteStore.getState().unsaved).toBe(false);
});
it("late old-account response is never displayed or retried as the new actor", async () => {
  let resolve: (value: Response) => void = () => {};
  vi.stubGlobal(
    "fetch",
    vi.fn((url: string) =>
      url === "/api/competitive-status"
        ? Promise.resolve(new Response(JSON.stringify(status)))
        : new Promise<Response>((done) => {
            resolve = done;
          }),
    ),
  );
  const view = render(<CompetitivePlay kind="daily" onExit={() => {}} />);
  fireEvent.click(await screen.findByRole("checkbox"));
  fireEvent.click(screen.getByRole("button", { name: "Start ranked Daily" }));
  mocks.actor = "00000000-0000-4000-8000-000000000003";
  view.rerender(<CompetitivePlay kind="daily" onExit={() => {}} />);
  await act(async () => {
    resolve(
      new Response(
        JSON.stringify({ source: "server-daily-v1", run: fixture() }),
      ),
    );
  });
  expect(
    screen.queryByRole("button", { name: "Confirm ranked answer" }),
  ).not.toBeInTheDocument();
  expect(
    screen.getByRole("button", { name: "Retry exact ranked request" }),
  ).toBeDisabled();
  expect(useExpeditionRouteStore.getState().unsaved).toBe(true);
});
it("deployment unavailable keeps local exit enabled and exposes no false ranked result", async () => {
  const onExit = vi.fn();
  vi.stubGlobal(
    "fetch",
    vi
      .fn()
      .mockResolvedValue(
        new Response(JSON.stringify({ ...status, daily: false })),
      ),
  );
  render(<CompetitivePlay kind="daily" onExit={onExit} />);
  await waitFor(() =>
    expect(
      screen.getByText(/Ranked play is unavailable or/),
    ).toBeInTheDocument(),
  );
  expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
  fireEvent.click(
    screen.getByRole("button", { name: "Back to local practice" }),
  );
  expect(onExit).toHaveBeenCalledOnce();
});
it("persisted Daily hint keeps the chosen country and does not remount its answering task", async () => {
  const initial = fixture();
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, options?: RequestInit) => {
      if (url === "/api/competitive-status")
        return new Response(JSON.stringify(status));
      const input = JSON.parse(options!.body as string);
      const run =
        input.operation === "issue"
          ? initial
          : {
              ...initial,
              revision: 2,
              task: { ...initial.task!, hint: "Synthetic persisted hint" },
            };
      return new Response(JSON.stringify({ source: "server-daily-v1", run }));
    }),
  );
  render(<CompetitivePlay kind="daily" onExit={() => {}} />);
  fireEvent.click(await screen.findByRole("checkbox"));
  fireEvent.click(screen.getByRole("button", { name: "Start ranked Daily" }));
  const input = await screen.findByRole("searchbox", {
    name: "Choose a country by name",
  });
  fireEvent.change(input, { target: { value: "United States" } });
  fireEvent.keyDown(input, { key: "Enter" });
  expect(useExpeditionRouteStore.getState().candidateCountryId).toBe("USA");
  fireEvent.click(
    screen.getByRole("button", { name: "Show ranked hint (−20 points)" }),
  );
  await screen.findByText("Synthetic persisted hint");
  expect(screen.getByText("Selected: United States")).toBeInTheDocument();
  expect(useExpeditionRouteStore.getState().candidateCountryId).toBe("USA");
  expect(
    screen.getByRole("button", { name: "Confirm ranked answer" }),
  ).toBeEnabled();
});
it.each(["flag-id", "facts-guess", "capital-match"] as const)(
  "%s public country-name choice highlights its canonical country without changing the answer",
  async (mode) => {
    const bodies: Record<string, unknown>[] = [];
    const selected = mode === "capital-match" ? "Paris" : "France";
    const run = {
      id: "00000000-0000-4000-8000-000000000002",
      mode,
      date: new Date().toISOString().slice(0, 10),
      revision: 1,
      phase: "answering",
      index: 0,
      totalQuestions: 10,
      remainingMilliseconds: 45000,
      question: {
        id: "synthetic-first",
        type: mode,
        prompt: "Synthetic public country question",
        choices: [selected, mode === "capital-match" ? "Ottawa" : "Canada"],
        ...(mode === "flag-id" ? { flagCode: "fr" } : {}),
      },
      feedback: null,
      result: null,
    };
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, options?: RequestInit) => {
        if (url === "/api/competitive-status")
          return new Response(JSON.stringify(status));
        const input = JSON.parse(options!.body as string);
        bodies.push(input);
        if (input.operation === "issue")
          return new Response(
            JSON.stringify({ source: "server-quiz-v1", run }),
          );
        if (input.action?.type === "answer")
          return new Response(
            JSON.stringify({
              source: "server-quiz-v1",
              run: {
                ...run,
                revision: 2,
                phase: "feedback",
                remainingMilliseconds: 0,
                question: null,
                feedback: {
                  answer: selected,
                  correctAnswer: selected,
                  isCorrect: true,
                  pointsEarned: 100,
                  explanation: "Synthetic accepted feedback",
                  countryId: "FRA",
                },
              },
            }),
          );
        return new Response(
          JSON.stringify({
            source: "server-quiz-v1",
            run: {
              ...run,
              revision: 3,
              index: 1,
              question: { ...run.question, id: "synthetic-next" },
            },
          }),
        );
      }),
    );
    render(<CompetitivePlay kind="quiz" mode={mode} onExit={() => {}} />);
    fireEvent.click(await screen.findByRole("checkbox"));
    fireEvent.click(screen.getByRole("button", { name: "Start ranked quiz" }));
    fireEvent.click(await screen.findByRole("radio", { name: selected }));
    expect(useExpeditionRouteStore.getState().candidateCountryId).toBe("FRA");
    fireEvent.click(
      screen.getByRole("button", { name: "Confirm ranked answer" }),
    );
    await screen.findByRole("button", { name: "Continue ranked run" });
    expect(bodies[1]).toMatchObject({
      action: { type: "answer", answer: selected },
    });
    expect(useExpeditionRouteStore.getState().candidateCountryId).toBe("FRA");
    fireEvent.click(
      screen.getByRole("button", { name: "Continue ranked run" }),
    );
    await screen.findByRole("radio", { name: selected });
    expect(useExpeditionRouteStore.getState().candidateCountryId).toBeNull();
  },
);

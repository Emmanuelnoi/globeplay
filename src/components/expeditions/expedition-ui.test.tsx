import { act, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import type { Expedition, ExpeditionTask } from "@/lib/expeditions/contracts";
import { startJourney, submitJourneyAnswer } from "@/lib/expeditions/journey";
import { ExpeditionLibrary, ExpeditionPreview } from "./expedition-library";
import { ExpeditionRunner } from "./expedition-runner";
import { ExpeditionResults } from "./expedition-results";
import { TaskControls } from "./task-controls";

const common = {
  version: 1 as const,
  prompt: "Synthetic task",
  accessiblePrompt: "Choose by name",
  explanation: "Synthetic explanation",
  sourceIds: ["fixture"],
  points: 100,
  hints: [{ text: "Synthetic hint", cost: 20 }],
};
const locate: ExpeditionTask = {
  ...common,
  type: "locate-country",
  answerCountryId: "USA",
};
const pack: Expedition = {
  schemaVersion: 1,
  id: "fixture",
  contentVersion: 1,
  title: "Synthetic journey",
  learningObjective: "Test connected learning",
  topic: "testing",
  difficulty: "introductory",
  durationMinutes: 5,
  locale: "en",
  review: { status: "draft" },
  sources: [
    {
      id: "fixture",
      title: "Synthetic source",
      url: "https://example.com/source",
      accessedOn: "2026-10-04",
    },
  ],
  prerequisiteIds: [],
  scoringVersion: 1,
  completionRule: "all-stops",
  stamp: { id: "fixture", title: "Synthetic stamp" },
  offlineAssets: [],
  stops: ["one", "two", "three"].map((id) => ({
    id,
    countryId: "USA",
    title: "Synthetic stop",
    story: "Synthetic narrative",
    camera: { latitude: 0, longitude: 0, distance: 6.5 },
    task: locate,
  })),
};
const options = [
  { id: "a", label: "First option" },
  { id: "b", label: "Second option" },
];
function ControlledTask({ task }: { task: ExpeditionTask }) {
  const [answer, setAnswer] = useState<string | string[]>("");
  return <TaskControls task={task} answer={answer} onChange={setAnswer} />;
}

it("disables a busy preview without inventing a prerequisite warning", () => {
  const onStart = vi.fn();
  const view = render(
    <ExpeditionPreview
      pack={pack}
      savedStops={0}
      mismatch={false}
      locked={false}
      disabled
      onStart={onStart}
      onBack={vi.fn()}
    />,
  );
  expect(
    screen.getByRole("button", { name: "Start expedition" }),
  ).toBeDisabled();
  expect(
    screen.queryByText(/Complete the prerequisite/),
  ).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Start expedition" }));
  expect(onStart).not.toHaveBeenCalled();
  view.rerender(
    <ExpeditionPreview
      pack={{ ...pack, prerequisiteIds: ["required-journey"] }}
      savedStops={0}
      mismatch={false}
      locked
      onStart={onStart}
      onBack={vi.fn()}
    />,
  );
  expect(screen.getByText(/Complete the prerequisite/)).toHaveTextContent(
    "required-journey",
  );
  expect(
    screen.getByRole("button", { name: "Start expedition" }),
  ).toBeDisabled();
});

describe("expedition accessible task controls", () => {
  it("offers search as a canvas-independent country answer and does not auto-submit", () => {
    const submitted = vi.fn();
    render(
      <form onSubmit={submitted}>
        <ControlledTask task={locate} />
      </form>,
    );
    expect(
      screen.queryByRole("button", { name: "United States" }),
    ).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Find a country"), {
      target: { value: "United States" },
    });
    fireEvent.click(screen.getByRole("button", { name: "United States" }));
    expect(screen.getByRole("status")).toHaveTextContent(
      "Selected: United States",
    );
    expect(submitted).not.toHaveBeenCalled();
  });
  it("orders places with named move controls without requiring drag", () => {
    const task: ExpeditionTask = {
      ...common,
      type: "order-places",
      places: [
        { id: "a", countryId: "USA", label: "Alpha" },
        { id: "b", countryId: "CAN", label: "Beta" },
      ],
      answerOrder: ["b", "a"],
    };
    render(<ControlledTask task={task} />);
    expect(
      screen.getByRole("button", { name: "Move Alpha up" }),
    ).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Move Beta up" }));
    expect(screen.getByRole("status")).toHaveTextContent("Beta → Alpha");
  });
  it.each(["multiple-choice", "route-clue"] as const)(
    "renders %s with ordinary radio controls",
    (type) => {
      render(
        <ControlledTask task={{ ...common, type, options, answerId: "a" }} />,
      );
      fireEvent.click(screen.getByLabelText("First option"));
      expect(screen.getByLabelText("First option")).toBeChecked();
    },
  );
  it("renders authored comparison measurements rather than inferring values", () => {
    render(
      <ControlledTask
        task={{
          ...common,
          type: "compare-insight",
          countryIds: ["USA", "CAN"],
          metric: "Synthetic metric",
          measurements: [
            {
              countryId: "USA",
              label: "Synthetic value",
              value: 42,
              unit: "units",
            },
            {
              countryId: "CAN",
              label: "Synthetic value",
              value: 12,
              unit: "units",
            },
          ],
          options,
          answerId: "a",
        }}
      />,
    );
    expect(screen.getByRole("table")).toHaveTextContent("42 units");
    expect(screen.getByRole("table")).toHaveTextContent("Canada");
  });
});

it("isolates broken content and clears explicit library filters", () => {
  const retry = vi.fn();
  render(
    <ExpeditionLibrary
      entries={[
        { id: pack.id, title: pack.title, pack },
        { id: "broken", title: "Broken route", error: "invalid-content" },
      ]}
      progress={[]}
      loading={false}
      onPreview={vi.fn()}
      onRetry={retry}
    />,
  );
  fireEvent.click(screen.getByRole("button", { name: "Retry Broken route" }));
  expect(retry).toHaveBeenCalledWith("broken");
  fireEvent.change(screen.getByLabelText("Difficulty"), {
    target: { value: "advanced" },
  });
  expect(screen.queryByText(pack.learningObjective)).not.toBeInTheDocument();
  expect(screen.getByText(/Unavailable:/)).toBeInTheDocument();
});
it("explains version updates without replacing the old record", () => {
  render(
    <ExpeditionPreview
      pack={pack}
      savedStops={0}
      mismatch={true}
      locked={false}
      onStart={vi.fn()}
      onBack={vi.fn()}
    />,
  );
  expect(screen.getByText(/old record is preserved/)).toBeInTheDocument();
  expect(
    screen.getByRole("button", { name: "Restart updated version" }),
  ).toBeEnabled();
  expect(
    screen.queryByRole("link", { name: /Synthetic source/ }),
  ).not.toBeInTheDocument();
});
it("announces feedback and selected versus correct answer", () => {
  const journey = submitJourneyAnswer(
    pack,
    startJourney(pack, "device"),
    "CAN",
  );
  render(
    <ExpeditionRunner
      pack={pack}
      journey={journey}
      busy={false}
      onSubmit={vi.fn()}
      onHint={vi.fn()}
      onContinue={vi.fn()}
      onExit={vi.fn()}
    />,
  );
  expect(
    screen.getByRole("heading", { name: "Not quite · 0 points" }),
  ).toHaveFocus();
  expect(screen.getByText("Your answer: Canada")).toBeInTheDocument();
  expect(screen.getByText("Correct answer: United States")).toBeInTheDocument();
});
it("presents stamp, personal best, and expandable answer review", () => {
  let journey = startJourney(pack, "device");
  for (let index = 0; index < 3; index++)
    journey = submitJourneyAnswer(
      pack,
      { ...journey, phase: "answering" },
      "USA",
    );
  journey = { ...journey, phase: "complete" };
  render(
    <ExpeditionResults
      pack={pack}
      record={{
        revision: 6,
        runId: "run",
        journey,
        activeMilliseconds: 5000,
        best: { score: 300, accuracy: 100, activeMilliseconds: 5000 },
        stamp: {
          id: "fixture",
          title: "Synthetic stamp",
          earnedAt: "2026-10-04T00:00:00Z",
        },
      }}
      onReplay={vi.fn()}
      onLibrary={vi.fn()}
    />,
  );
  expect(
    screen.getByRole("heading", { name: "Synthetic stamp" }),
  ).toBeInTheDocument();
  expect(screen.getByText(/Personal best/)).toHaveTextContent("300 points");
  expect(screen.getAllByText(/Correct answer: United States/)).toHaveLength(3);
});
it("presents a semantic route manifest with version-matched progress and one readiness caption", () => {
  const preview = vi.fn();
  render(
    <ExpeditionLibrary
      entries={[{ id: pack.id, title: pack.title, pack }]}
      progress={[
        {
          packId: pack.id,
          contentVersion: pack.contentVersion,
          completedStops: 1,
          totalStops: 3,
          completed: false,
        },
        {
          packId: pack.id,
          contentVersion: 0,
          completedStops: 3,
          totalStops: 3,
          completed: true,
        },
      ]}
      loading={false}
      onPreview={preview}
      onRetry={vi.fn()}
    />,
  );
  expect(
    screen.getByRole("table", { name: "Expedition route manifest" }),
  ).toHaveTextContent("Synthetic journey");
  expect(
    screen.getByRole("progressbar", {
      name: "Synthetic journey saved progress",
    }),
  ).toHaveAttribute("value", "1");
  expect(screen.getByText("1/3 saved")).toBeVisible();
  expect(screen.queryByText("Available offline")).not.toBeInTheDocument();
  expect(screen.queryByText(/Text ready/)).not.toBeInTheDocument();
  expect(screen.queryByText(pack.learningObjective)).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Continue journey" }));
  expect(preview).toHaveBeenCalledWith(pack);
});

it("withholds answer-bearing facts and upcoming stop labels until confirmation", () => {
  const props = {
    pack,
    busy: false,
    onSubmit: vi.fn(),
    onHint: vi.fn(),
    onContinue: vi.fn(),
    onExit: vi.fn(),
  };
  const journey = startJourney(pack, "device");
  const view = render(<ExpeditionRunner {...props} journey={journey} />);
  expect(screen.getByRole("heading", { name: "Synthetic task" })).toHaveFocus();
  expect(screen.queryByText("Synthetic narrative")).not.toBeInTheDocument();
  expect(
    screen.queryByText("Synthetic stop", { exact: false }),
  ).not.toBeInTheDocument();
  expect(screen.queryByText("Synthetic explanation")).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: /Hint 1/ })).toBeEnabled();
  view.rerender(
    <ExpeditionRunner
      {...props}
      journey={submitJourneyAnswer(pack, journey, "CAN")}
    />,
  );
  expect(screen.getByText("Synthetic narrative")).toBeInTheDocument();
  expect(screen.getByText("Synthetic explanation")).toBeInTheDocument();
  expect(screen.queryByText("View sources")).not.toBeInTheDocument();
});

it("rejects empty submissions and ignores globe selections while saving", () => {
  const props = {
    pack,
    journey: startJourney(pack, "device"),
    onSubmit: vi.fn(),
    onHint: vi.fn(),
    onContinue: vi.fn(),
    onExit: vi.fn(),
    onCandidate: vi.fn(),
  };
  const view = render(<ExpeditionRunner {...props} busy={false} />);
  const form = screen
    .getByRole("button", { name: "Confirm answer" })
    .closest("form")!;
  fireEvent.submit(form);
  expect(props.onSubmit).not.toHaveBeenCalled();
  const select = (countryId: string) =>
    act(() => {
      window.dispatchEvent(
        new CustomEvent("globeplay:expedition-country-selected", {
          detail: { countryId },
        }),
      );
    });
  select("USA");
  expect(props.onCandidate).toHaveBeenLastCalledWith("USA");
  view.rerender(<ExpeditionRunner {...props} busy />);
  select("CAN");
  fireEvent.submit(form);
  expect(props.onCandidate).toHaveBeenCalledTimes(1);
  expect(props.onSubmit).not.toHaveBeenCalled();
  view.rerender(<ExpeditionRunner {...props} busy={false} />);
  fireEvent.submit(form);
  expect(props.onSubmit).toHaveBeenCalledWith("USA");
});

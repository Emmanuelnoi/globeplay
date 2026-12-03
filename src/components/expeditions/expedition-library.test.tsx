import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { expect, it, vi } from "vitest";
import wonders from "@/lib/expeditions/content/wonders-of-the-world";
import type { Expedition } from "@/lib/expeditions/contracts";
import {
  ExpeditionLibrary,
  type LibraryEntry,
  type LibraryProgress,
} from "./expedition-library";

function entry(id: string, topic = "landmarks"): LibraryEntry {
  const pack: Expedition = { ...wonders, id, title: id, topic };
  return { id, title: id, pack };
}
const entries = [
  entry("completed-a"),
  entry("new-a"),
  entry("unfinished-a"),
  entry("new-b"),
  entry("new-c", "capitals"),
  {
    id: "unavailable",
    title: "Unavailable route",
    error: "Content unavailable",
  },
];
const progress: LibraryProgress[] = [
  {
    packId: "completed-a",
    contentVersion: wonders.contentVersion,
    completedStops: wonders.stops.length,
    totalStops: wonders.stops.length,
    completed: true,
  },
  {
    packId: "unfinished-a",
    contentVersion: wonders.contentVersion,
    completedStops: 1,
    totalStops: wonders.stops.length,
    completed: false,
  },
];
function renderLibrary() {
  const onPreview = vi.fn();
  const onRetry = vi.fn();
  render(
    <ExpeditionLibrary
      entries={entries}
      progress={progress}
      onPreview={onPreview}
      onRetry={onRetry}
      loading={false}
    />,
  );
  return { onPreview, onRetry };
}
function visibleTitles() {
  return [
    ...screen.getByRole("table").querySelectorAll(".expedition-manifest-title"),
  ].map((node) => node.textContent);
}

it("shortlists three routes with unfinished first, then new, and expands all groups including retryable content", async () => {
  const { onPreview, onRetry } = renderLibrary();
  expect(visibleTitles()).toEqual(["unfinished-a", "new-a", "new-b"]);
  expect(screen.getByText("6 routes")).toBeInTheDocument();
  const table = screen.getByRole("table");
  fireEvent.click(
    within(table).getByRole("button", { name: "Continue journey" }),
  );
  expect(onPreview).toHaveBeenCalledWith(entries[2].pack);
  const toggle = screen.getByRole("button", { name: "View all routes (6)" });
  expect(toggle).toHaveAttribute("aria-expanded", "false");
  expect(
    document.getElementById(toggle.getAttribute("aria-controls")!),
  ).toContainElement(table);
  fireEvent.click(toggle);
  expect(visibleTitles()).toEqual([
    "unfinished-a",
    "new-a",
    "new-b",
    "new-c",
    "completed-a",
    "Unavailable route",
  ]);
  fireEvent.click(
    screen.getByRole("button", { name: "Retry Unavailable route" }),
  );
  expect(onRetry).toHaveBeenCalledWith("unavailable");
  fireEvent.click(screen.getByRole("button", { name: "Show fewer routes" }));
  expect(visibleTitles()).toHaveLength(3);
  await waitFor(() =>
    expect(
      screen.getByRole("button", { name: "View all routes (6)" }),
    ).toHaveFocus(),
  );
});

it("resets an expanded catalog when filters change and omits a redundant toggle for three or fewer matches", () => {
  renderLibrary();
  fireEvent.click(screen.getByRole("button", { name: "View all routes (6)" }));
  fireEvent.click(screen.getByText(/Filter/, { selector: "summary" }));
  fireEvent.change(screen.getByRole("combobox", { name: "Topic" }), {
    target: { value: "landmarks" },
  });
  expect(visibleTitles()).toEqual(["unfinished-a", "new-a", "new-b"]);
  expect(
    screen.getByRole("button", { name: "View all routes (5)" }),
  ).toHaveAttribute("aria-expanded", "false");
  fireEvent.click(screen.getByRole("button", { name: "View all routes (5)" }));
  fireEvent.change(screen.getByRole("combobox", { name: "Topic" }), {
    target: { value: "capitals" },
  });
  expect(visibleTitles()).toEqual(["new-c", "Unavailable route"]);
  expect(
    screen.queryByRole("button", { name: /View all|Show fewer/ }),
  ).not.toBeInTheDocument();
});

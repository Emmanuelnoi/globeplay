import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import { useExpeditionRouteStore } from "@/stores/expedition-route-store";
import { usePreferencesStore } from "@/stores/preferences-store";
import { ExpeditionWorkbench } from "./expedition-workbench";

const mocks = vi.hoisted(() => ({
  save: vi.fn(),
  load: vi.fn(),
  list: vi.fn(),
  account: { status: "disabled", user: null as { id: string } | null },
}));
vi.mock("@/components/account/use-account", () => ({
  useAccount: () => mocks.account,
}));
vi.mock("@/lib/expeditions/progress-repository", () => ({
  saveExpeditionProgress: mocks.save,
  loadExpeditionProgress: mocks.load,
  listExpeditionProgress: mocks.list,
}));
// These tests exercise owner/save/navigation safeguards, not lazy pack loading.
// Resolve one validated bundled fixture before tests start so a cold dynamic
// catalog transform cannot consume Testing Library's element-wait timeout.
vi.mock("@/lib/expeditions/catalog", async () => {
  const [{ default: pack }, { createExpeditionRepository }] = await Promise.all(
    [
      import("@/lib/expeditions/content/wonders-of-the-world"),
      import("@/lib/expeditions/repository"),
    ],
  );
  const catalog = [{ ...pack, bundled: true, load: async () => pack }];
  return {
    EXPEDITION_CATALOG: catalog,
    expeditionRepository: createExpeditionRepository(catalog),
  };
});
beforeEach(() => {
  mocks.account.status = "disabled";
  mocks.account.user = null;
  window.history.replaceState(null, "", "/?mode=expeditions");
  useExpeditionRouteStore.setState({
    active: false,
    unsaved: false,
    route: null,
  });
  usePreferencesStore.setState({ collapsed: {} });
  mocks.load.mockReset().mockResolvedValue({ status: "empty" });
  mocks.list.mockReset().mockResolvedValue([]);
  mocks.save
    .mockReset()
    .mockImplementation(async (_owner, _pack, journey, options) => ({
      status: "ready",
      record: {
        revision: options.expectedRevision + 1,
        runId: options.runId,
        journey,
        activeMilliseconds: options.activeMilliseconds,
      },
    }));
});

it("pins a failed checkpoint to its original owner through auth loading and account switch", async () => {
  const ownerA = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
  const ownerB = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
  mocks.account.status = "ready";
  mocks.account.user = { id: ownerA };
  const view = render(<ExpeditionWorkbench />);
  await start();
  mocks.save.mockRejectedValueOnce(new Error("Storage denied"));
  fireEvent.click(screen.getByRole("button", { name: /Hint 1/ }));
  await screen.findByRole("button", { name: "Retry checkpoint save" });
  mocks.account.status = "loading";
  mocks.account.user = null;
  view.rerender(<ExpeditionWorkbench />);
  expect(
    screen.getByRole("button", { name: "Retry checkpoint save" }),
  ).toBeInTheDocument();
  mocks.account.status = "ready";
  mocks.account.user = { id: ownerB };
  view.rerender(<ExpeditionWorkbench />);
  expect(screen.getByText(/checkpoint remains pinned/)).toBeInTheDocument();
  fireEvent.click(
    screen.getByRole("button", { name: "Retry checkpoint save" }),
  );
  await waitFor(() =>
    expect(useExpeditionRouteStore.getState().unsaved).toBe(false),
  );
  expect(mocks.save.mock.calls.at(-1)![0]).toBe(`account:${ownerA}`);
  await waitFor(() =>
    expect(mocks.list).toHaveBeenCalledWith(`account:${ownerB}`),
  );
});
async function start() {
  fireEvent.click(
    (await screen.findAllByRole("button", { name: "Preview route" }))[0],
  );
  fireEvent.click(
    await screen.findByRole("button", { name: "Start expedition" }),
  );
  await screen.findByLabelText("Find a country");
}
it("marks unsaved synchronously, preserves failed hints across history, warns on unload and retries", async () => {
  render(<ExpeditionWorkbench />);
  await start();
  mocks.save.mockRejectedValueOnce(new Error("Storage denied"));
  fireEvent.click(screen.getByRole("button", { name: /Hint 1/ }));
  expect(useExpeditionRouteStore.getState().unsaved).toBe(true);
  await screen.findByRole("button", { name: "Retry checkpoint save" });
  const unload = new Event("beforeunload", { cancelable: true });
  window.dispatchEvent(unload);
  expect(unload.defaultPrevented).toBe(true);
  act(() => {
    window.history.replaceState(null, "", "/?mode=expeditions");
    window.dispatchEvent(new PopStateEvent("popstate"));
  });
  expect(
    screen.getByRole("button", { name: "Retry checkpoint save" }),
  ).toBeInTheDocument();
  fireEvent.click(
    screen.getByRole("button", { name: "Retry checkpoint save" }),
  );
  await waitFor(() =>
    expect(useExpeditionRouteStore.getState().unsaved).toBe(false),
  );
  expect(mocks.save.mock.calls.at(-1)![2].currentHints).toEqual([0]);
});
it("keeps a CAS-conflicting answer until the explicitly labelled discard action", async () => {
  render(<ExpeditionWorkbench />);
  await start();
  mocks.save.mockResolvedValueOnce({ status: "conflict" });
  fireEvent.change(screen.getByLabelText("Find a country"), {
    target: { value: "Canada" },
  });
  fireEvent.click(screen.getByRole("button", { name: /^Canada$/ }));
  fireEvent.click(screen.getByRole("button", { name: "Confirm answer" }));
  await screen.findByText(/Another tab saved this journey/);
  expect(useExpeditionRouteStore.getState().unsaved).toBe(true);
  expect(screen.getByText("Your answer: Canada")).toBeInTheDocument();
  fireEvent.click(
    screen.getByRole("button", {
      name: "Discard unsaved answer and reload saved progress",
    }),
  );
  await screen.findByRole("button", { name: "Start expedition" });
  expect(useExpeditionRouteStore.getState().unsaved).toBe(false);
});

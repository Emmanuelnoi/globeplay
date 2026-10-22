import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import { useDiscoverySceneStore } from "@/stores/discovery-scene-store";
import { useWorkspaceStore } from "@/stores/workspace-store";
import { DiscoveryCollection } from "./discovery-collection";
const mocks = vi.hoisted(() => ({
  load: vi.fn(),
  account: {
    status: "disabled",
    user: null as { id: string } | null,
    refresh: vi.fn(),
  },
}));
vi.mock("@/lib/expeditions/discoveries", () => ({
  loadWondersDiscoveries: mocks.load,
}));
vi.mock("@/components/account/use-account", () => ({
  useAccount: () => mocks.account,
}));
const petra = {
  id: "petra",
  kind: "petra",
  title: "Petra, Jordan",
  latitude: 30.33,
  longitude: 35.44,
  explanation: "Petra is in Jordan.",
  sources: [
    {
      id: "petra",
      title: "Petra source",
      url: "https://whc.unesco.org/en/list/326/",
    },
  ],
};
beforeEach(() => {
  useDiscoverySceneStore.setState({ lease: null, command: null });
  mocks.account.status = "disabled";
  mocks.account.user = null;
  mocks.load.mockReset().mockResolvedValue({ status: "ready", items: [petra] });
});
function expand() {
  fireEvent.click(screen.getByRole("button", { name: "Discoveries" }));
}

it("list and engine selection share details, announcement and focus return, and hidden disclosures remove hit targets", async () => {
  const view = render(<DiscoveryCollection visible />);
  expand();
  const place = await screen.findByRole("button", { name: "Petra, Jordan" });
  await waitFor(() =>
    expect(useDiscoverySceneStore.getState().command?.landmarks).toHaveLength(
      1,
    ),
  );
  fireEvent.click(place);
  expect(screen.getByRole("heading", { name: "Place details" })).toHaveFocus();
  expect(useWorkspaceStore.getState().announcement).toBe(
    "Petra, Jordan selected.",
  );
  expect(
    screen.getByText("Complete the expedition to earn its stamp."),
  ).toBeVisible();
  expect(screen.getByRole("link", { name: "Petra source" })).toHaveAttribute(
    "href",
    petra.sources[0].url,
  );
  fireEvent.click(screen.getByRole("button", { name: "Back to discoveries" }));
  expect(place).toHaveFocus();
  const scope = useDiscoverySceneStore.getState().command!.scope;
  act(() =>
    window.dispatchEvent(
      new CustomEvent("globeplay:discovery-selected", {
        detail: { scope, id: "petra" },
      }),
    ),
  );
  expect(screen.getByRole("heading", { name: "Place details" })).toBeVisible();
  view.rerender(<DiscoveryCollection visible={false} />);
  expect(useDiscoverySceneStore.getState().command).toBeNull();
  view.rerender(<DiscoveryCollection visible />);
  await screen.findByRole("button", { name: "Petra, Jordan" });
  expand();
  expect(useDiscoverySceneStore.getState().command).toBeNull();
});

it("clears immediately through account loading/sign-out and rejects stale owner responses", async () => {
  let resolveOld!: (value: unknown) => void;
  mocks.account.status = "ready";
  mocks.account.user = { id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa" };
  mocks.load.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        resolveOld = resolve;
      }),
  );
  const view = render(<DiscoveryCollection visible />);
  expand();
  expect(screen.getByText("Loading discoveries…")).toBeVisible();
  mocks.account.status = "loading";
  mocks.account.user = null;
  view.rerender(<DiscoveryCollection visible />);
  expect(useDiscoverySceneStore.getState().command).toBeNull();
  mocks.account.status = "ready";
  mocks.account.user = { id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb" };
  mocks.load.mockResolvedValueOnce({ status: "ready", items: [] });
  view.rerender(<DiscoveryCollection visible />);
  await screen.findByText("Complete a Wonders stop to reveal a place here.");
  await act(async () => resolveOld({ status: "ready", items: [petra] }));
  expect(
    screen.queryByRole("button", { name: "Petra, Jordan" }),
  ).not.toBeInTheDocument();
  mocks.account.user = null;
  view.rerender(<DiscoveryCollection visible />);
  await waitFor(() => expect(mocks.load).toHaveBeenLastCalledWith("device"));
});

it("out-of-order reloads, unavailable storage and retries cannot fabricate discoveries", async () => {
  let resolveOld!: (value: unknown) => void;
  mocks.load.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        resolveOld = resolve;
      }),
  );
  render(<DiscoveryCollection visible />);
  expand();
  mocks.load.mockRejectedValueOnce(new Error("Storage denied"));
  act(() => window.dispatchEvent(new Event("globeplay:expedition-saved")));
  await screen.findByRole("button", { name: "Retry discoveries" });
  await act(async () => resolveOld({ status: "ready", items: [petra] }));
  expect(useDiscoverySceneStore.getState().command).toBeNull();
  expect(screen.queryByText(/Saved on this device/)).not.toBeInTheDocument();
  mocks.load.mockResolvedValueOnce({ status: "ready", items: [] });
  fireEvent.click(screen.getByRole("button", { name: "Retry discoveries" }));
  await screen.findByRole("button", { name: "Open expeditions" });
});

it("opens Passport for the current account rather than device history", async () => {
  mocks.account.status = "ready";
  mocks.account.user = { id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa" };
  const listener = vi.fn();
  window.addEventListener("globeplay:open-passport", listener);
  try {
    render(<DiscoveryCollection visible />);
    expand();
    fireEvent.click(
      await screen.findByRole("button", { name: "Petra, Jordan" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "View passport" }));
    expect((listener.mock.calls[0][0] as CustomEvent).detail).toEqual({
      source: "account",
    });
  } finally {
    window.removeEventListener("globeplay:open-passport", listener);
  }
});

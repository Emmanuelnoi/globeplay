import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import { JourneyBuilder } from "./journey-builder";
import {
  createCustomJourneyStore,
  customJourneySession,
} from "@/stores/custom-journey-store";
import { emptyJourney } from "@/lib/custom-journey/model";
import type { JourneySnapshot } from "@/lib/custom-journey/repository";
import { useCustomJourneySceneStore } from "@/stores/custom-journey-scene-store";
const identity = vi.hoisted(() => ({
  status: "disabled",
  user: null as { id: string } | null,
}));
vi.mock("@/components/account/use-account", () => ({
  useAccount: () => ({ ...identity, refresh: vi.fn() }),
}));
vi.mock("@/stores/custom-journey-store", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/stores/custom-journey-store")>()),
  customJourneySession: vi.fn(),
}));
beforeEach(() => {
  identity.status = "disabled";
  identity.user = null;
  useCustomJourneySceneStore.setState({ route: null, lease: null });
});
it("clears the previous owner immediately and ignores a late previous-owner load", async () => {
  const owner = "account:11111111-1111-4111-8111-111111111111";
  let finish!: (value: JourneySnapshot) => void;
  const save = vi.fn();
  const a = createCustomJourneyStore("device", {
    load: () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
    save,
  });
  const b = createCustomJourneyStore(owner, {
    load: async () => ({
      record: {
        ...emptyJourney(owner),
        countries: ["JPN", "CAN", "AUS"],
        phase: "active",
      },
      token: "b",
      repaired: false,
    }),
    save,
  });
  vi.mocked(customJourneySession).mockImplementation((id) =>
    id === "device" ? a : b,
  );
  const view = render(<JourneyBuilder />);
  view.container.querySelector("details")!.open = true;
  await waitFor(() => expect(finish).toBeDefined());
  identity.status = "ready";
  identity.user = { id: owner.slice(8) };
  view.rerender(<JourneyBuilder />);
  await screen.findByRole("heading", { name: /Stop 1 of 3 · Japan/ });
  await act(async () =>
    finish({
      record: {
        ...emptyJourney("device"),
        countries: ["FRA", "BRA", "DEU"],
        phase: "active",
      },
      token: "a",
      repaired: false,
    }),
  );
  expect(screen.queryByRole("heading", { name: /France/ })).toBeNull();
  expect(useCustomJourneySceneStore.getState().route?.scope).toBe(
    `custom-journey:${owner}`,
  );
  identity.status = "loading";
  identity.user = null;
  view.rerender(<JourneyBuilder />);
  expect(screen.queryByRole("heading", { name: /Japan/ })).toBeNull();
  expect(useCustomJourneySceneStore.getState().route).toBeNull();
});
it("exposes repair and retry state without disabling in-memory editing", async () => {
  const store = createCustomJourneyStore("device", {
    load: vi.fn().mockRejectedValue(new Error("denied")),
    save: vi.fn(),
  });
  vi.mocked(customJourneySession).mockReturnValue(store);
  const view = render(<JourneyBuilder />);
  view.container.querySelector("details")!.open = true;
  await screen.findByRole("button", { name: "Retry saving journey" });
  fireEvent.change(screen.getByRole("searchbox"), {
    target: { value: "France" },
  });
  fireEvent.click(
    screen.getByRole("button", { name: "Add France to journey" }),
  );
  expect(store.getState().record.countries).toEqual(["FRA"]);
  expect(store.getState().dirty).toBe(true);
  expect(screen.getByRole("button", { name: "Start journey" })).toBeDisabled();
});

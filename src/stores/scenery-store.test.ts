import { beforeEach, expect, it, vi } from "vitest";
import {
  connectSceneryPreferences,
  parseScenery,
  SCENERY_KEY,
  useSceneryStore as store,
} from "./scenery-store";
beforeEach(() =>
  store.setState({
    preference: "auto",
    availability: "ready",
    storageUnavailable: false,
    tier: undefined,
  }),
);
it.each([
  null,
  "bad",
  "null",
  '"off"',
  '{"version":2,"scenery":"off"}',
  '{"version":1,"scenery":"on"}',
])("defaults malformed preference %s to Auto", (raw) =>
  expect(parseScenery(raw)).toBe("auto"),
);
it("persists only its visual preference and refreshes tabs without echo writes", () => {
  const getItem = vi.fn(() => JSON.stringify({ version: 1, scenery: "off" }));
  const setItem = vi.fn();
  const connection = connectSceneryPreferences({ getItem, setItem });
  expect(store.getState().preference).toBe("off");
  expect(setItem).not.toHaveBeenCalled();
  store.getState().setPreference("auto");
  expect(setItem).toHaveBeenCalledExactlyOnceWith(
    SCENERY_KEY,
    JSON.stringify({ version: 1, scenery: "auto" }),
  );
  connection.refresh();
  expect(store.getState().preference).toBe("off");
  expect(setItem).toHaveBeenCalledTimes(1);
  connection.dispose();
  store.getState().setPreference("auto");
  expect(setItem).toHaveBeenCalledTimes(1);
});
it("keeps Off usable if storage reads or writes are denied", () => {
  const connection = connectSceneryPreferences({
    getItem() {
      throw new Error("denied");
    },
    setItem() {
      throw new Error("quota");
    },
  });
  store.getState().setPreference("off");
  expect(store.getState().preference).toBe("off");
  expect(store.getState().storageUnavailable).toBe(true);
  connection.dispose();
});

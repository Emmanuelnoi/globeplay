import { beforeEach, describe, expect, it, vi } from "vitest";
import { connectPreferences, usePreferencesStore } from "./preferences-store";
beforeEach(() =>
  usePreferencesStore.setState({
    collapsed: {},
    dirty: {},
    expeditionTravel: "animated",
    travelDirty: false,
    status: "loading",
  }),
);
describe("versioned dock preferences", () => {
  it("preserves user edits made before settings hydration", () => {
    usePreferencesStore.getState().setCollapsed("explore", true);
    const write = vi.fn();
    const connection = connectPreferences({
      read: () => ({
        schemaVersion: 1,
        workbenchCollapsed: { explore: false, quiz: true },
      }),
      write,
    });
    expect(usePreferencesStore.getState().collapsed).toEqual({
      explore: true,
      quiz: true,
    });
    expect(write).toHaveBeenCalledWith({
      schemaVersion: 1,
      workbenchCollapsed: { explore: true, quiz: true },
    });
    connection.dispose();
  });
  it("keeps the dock usable when its preference cannot be saved", () => {
    const connection = connectPreferences({
      read: () => ({ schemaVersion: 1, workbenchCollapsed: {} }),
      write: () => {
        throw new Error("quota");
      },
    });
    usePreferencesStore.getState().setCollapsed("explore", true);
    expect(usePreferencesStore.getState()).toMatchObject({
      collapsed: { explore: true },
      dirty: { explore: true },
      status: "error",
    });
    connection.dispose();
  });
  it("does not replace malformed/newer settings with default preferences", () => {
    const write = vi.fn();
    const connection = connectPreferences({
      read: () => {
        throw new Error("future schema");
      },
      write,
    });
    expect(usePreferencesStore.getState().status).toBe("error");
    expect(write).not.toHaveBeenCalled();
    connection.dispose();
  });
});

it("preserves travel choices made before hydration and merges dock changes", () => {
  usePreferencesStore.getState().setExpeditionTravel("instant");
  let settings = {
    schemaVersion: 1 as const,
    workbenchCollapsed: { quiz: true },
    expeditionTravel: "animated" as "animated" | "instant",
  };
  const connection = connectPreferences({
    read: () => settings,
    write: (value) => {
      settings = value as typeof settings;
    },
  });
  expect(settings.expeditionTravel).toBe("instant");
  usePreferencesStore.getState().setCollapsed("explore", true);
  expect(settings.expeditionTravel).toBe("instant");
  expect(settings.workbenchCollapsed).toEqual({ quiz: true, explore: true });
  usePreferencesStore.setState({ expeditionTravel: "animated" });
  connection.refresh();
  expect(usePreferencesStore.getState().expeditionTravel).toBe("instant");
  connection.dispose();
});
it("retains an unsaved travel choice when storage fails", () => {
  const connection = connectPreferences({
    read: () => ({ schemaVersion: 1, workbenchCollapsed: {} }),
    write: () => {
      throw new Error("quota");
    },
  });
  usePreferencesStore.getState().setExpeditionTravel("instant");
  connection.refresh();
  expect(usePreferencesStore.getState()).toMatchObject({
    expeditionTravel: "instant",
    travelDirty: true,
    status: "error",
  });
  connection.dispose();
});

import { beforeEach, describe, expect, it, vi } from "vitest";
import { connectPreferences, usePreferencesStore } from "./preferences-store";
beforeEach(() =>
  usePreferencesStore.setState({ collapsed: {}, dirty: {}, status: "loading" }),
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

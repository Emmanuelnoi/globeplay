import { beforeEach, expect, it } from "vitest";
import { canApplyUpdate } from "./browser-runtime";
import { useLocalProgressStore } from "@/stores/local-progress-store";
import { usePreferencesStore } from "@/stores/preferences-store";

beforeEach(() => {
  useLocalProgressStore.setState({ status: "ready", unsaved: 0, queued: 3 });
  usePreferencesStore.setState({ dirty: {} });
});
it("permits updates with committed anonymous queue entries, without pretending they are synced", () => {
  expect(canApplyUpdate()).toBe(true);
});
it("blocks updates during hydration, active saves, failures, and unsaved intent", () => {
  for (const status of ["loading", "saving", "error"] as const) {
    useLocalProgressStore.setState({ status });
    expect(canApplyUpdate()).toBe(false);
  }
  useLocalProgressStore.setState({ status: "ready", unsaved: 1 });
  expect(canApplyUpdate()).toBe(false);
});
it("blocks updates when a preference has not committed", () => {
  usePreferencesStore.setState({ dirty: { explore: false } });
  expect(canApplyUpdate()).toBe(false);
});

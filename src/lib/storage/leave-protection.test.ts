import { beforeEach, expect, it } from "vitest";
import { startLeaveProtection } from "./leave-protection";
import { useLocalProgressStore } from "@/stores/local-progress-store";
import { usePreferencesStore } from "@/stores/preferences-store";
import { useDiscoveryStore } from "@/stores/discovery-store";
import { useQuizStore, flushQuizWrites } from "@/stores/quiz-store";
import { useWorkspaceStore } from "@/stores/workspace-store";
beforeEach(async () => {
  useQuizStore.getState().reset();
  await flushQuizWrites();
  useLocalProgressStore.setState({ status: "ready", unsaved: 0, queued: 9 });
  usePreferencesStore.setState({ dirty: {} });
  useDiscoveryStore.setState({ records: {} });
});
it("protects an in-tab quiz with the existing listener until explicitly discarded", async () => {
  useWorkspaceStore.setState({ activeMode: "quiz" });
  const stop = startLeaveProtection();
  expect(prevented()).toBe(false);
  await useQuizStore.getState().start({
    mode: "capital-match",
    difficulty: "easy",
    questionCount: 5,
    seed: "leave",
  });
  expect(prevented()).toBe(true);
  useQuizStore.getState().reset();
  await flushQuizWrites();
  expect(prevented()).toBe(false);
  stop();
});
it("covers exploration buffered before the persistence module finishes loading", () => {
  useLocalProgressStore.setState({ status: "loading", unsaved: 0 });
  const stop = startLeaveProtection();
  useDiscoveryStore.setState({
    records: {
      FRA: {
        countryId: "FRA",
        firstDiscoveredAt: "2020-01-01T00:00:00.000Z",
        source: "search",
      },
    },
  });
  expect(prevented()).toBe(true);
  useLocalProgressStore.setState({ status: "ready" });
  expect(prevented()).toBe(false);
  stop();
});
function prevented() {
  const event = new Event("beforeunload", { cancelable: true });
  window.dispatchEvent(event);
  return event.defaultPrevented;
}
it("warns only for pending local writes and removes the warning after commit", () => {
  const stop = startLeaveProtection();
  expect(prevented()).toBe(false);
  useLocalProgressStore.setState({ status: "error", unsaved: 1 });
  expect(prevented()).toBe(true);
  useLocalProgressStore.setState({ status: "ready", unsaved: 0 });
  expect(prevented()).toBe(false);
  stop();
});
it("protects active restores and dirty preferences, then cleans up on unmount", () => {
  const stop = startLeaveProtection();
  useLocalProgressStore.setState({ status: "saving" });
  expect(prevented()).toBe(true);
  useLocalProgressStore.setState({ status: "ready" });
  usePreferencesStore.setState({ dirty: { explore: true } });
  expect(prevented()).toBe(true);
  stop();
  expect(prevented()).toBe(false);
});

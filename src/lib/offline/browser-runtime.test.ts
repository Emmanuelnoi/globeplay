import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { canApplyUpdate, workerRequest } from "./browser-runtime";
import { useLocalProgressStore } from "@/stores/local-progress-store";
import { usePreferencesStore } from "@/stores/preferences-store";
import { useQuizStore, flushQuizWrites } from "@/stores/quiz-store";
import { useWorkspaceStore } from "@/stores/workspace-store";
import { useExpeditionRouteStore } from "@/stores/expedition-route-store";

beforeEach(async () => {
  useQuizStore.getState().reset();
  await flushQuizWrites();
  useLocalProgressStore.setState({ status: "ready", unsaved: 0, queued: 3 });
  usePreferencesStore.setState({ dirty: {} });
  useExpeditionRouteStore.getState().setProgressState(false, false);
});
it("blocks a worker reload while quiz progress is still only in this tab", async () => {
  useWorkspaceStore.setState({ activeMode: "quiz" });
  await useQuizStore.getState().start({
    mode: "capital-match",
    difficulty: "easy",
    questionCount: 5,
    seed: "update",
  });
  expect(canApplyUpdate()).toBe(false);
  useQuizStore.getState().reset();
  await flushQuizWrites();
  expect(canApplyUpdate()).toBe(true);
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
it("defers worker reloads during a journey or a failed expedition checkpoint", () => {
  const expedition = useExpeditionRouteStore.getState();
  expedition.setProgressState(true, false);
  expect(canApplyUpdate()).toBe(false);
  expedition.setProgressState(false, true);
  expect(canApplyUpdate()).toBe(false);
  expedition.setProgressState(false, false);
  expect(canApplyUpdate()).toBe(true);
});

afterEach(() => {
  vi.useRealTimers();
  Reflect.deleteProperty(navigator, "serviceWorker");
});
it("keeps a slow download alive while files arrive, then fails if it stalls", async () => {
  vi.useFakeTimers();
  const container = new EventTarget();
  Object.defineProperty(navigator, "serviceWorker", {
    configurable: true,
    value: container,
  });
  const worker = { postMessage: vi.fn() } as unknown as ServiceWorker;
  const outcome = vi.fn();
  void workerRequest(worker, "DOWNLOAD_MAPS").catch(outcome);
  for (let file = 0; file < 4; file++) {
    await vi.advanceTimersByTimeAsync(100_000);
    const event = new MessageEvent("message", {
      data: { type: "OFFLINE_DOWNLOAD" },
    });
    Object.defineProperty(event, "source", { value: worker });
    container.dispatchEvent(event);
  }
  expect(outcome).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(120_000);
  expect(outcome).toHaveBeenCalledOnce();
});

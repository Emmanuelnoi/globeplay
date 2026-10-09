import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  openProgressDatabase,
  type ProgressConnection,
} from "@/lib/storage/database";
import { writeProgressPermission } from "./progress-permission";
import { createAccountStore } from "./account-store";
import { captureGameplayOwner } from "./gameplay-owner";
import {
  CLOUD_RUNTIME_HINT,
  startBrowserCloudProgress,
} from "./browser-account-progress";

const a = "11111111-1111-4111-8111-111111111111",
  b = "22222222-2222-4222-8222-222222222222";
const mock = vi.hoisted(() => ({
  owner: null as string | null,
  callbacks: new Set<(event: string) => void>(),
  getBrowser: vi.fn(),
  discovery: vi.fn(),
}));
vi.mock("@/lib/auth/browser", () => ({
  getBrowserAuthClient: mock.getBrowser,
}));
vi.mock("./modern-repository", () => ({
  createModernProgressRepository: (_client: unknown, ownerId: string) => ({
    ownerId,
    quizPage: async () => ({ quizzes: [], next: null }),
    discoveryPage: async () => ({ discoveries: [], next: null }),
    recordDiscovery: async (event: { eventId: string }) => {
      mock.discovery(event);
      return { ownerId, deliveryKey: `discovery:${event.eventId}` };
    },
    saveQuiz: vi.fn(),
    profile: vi.fn(),
  }),
}));
let db: ProgressConnection;
let stop: (() => void) | undefined;
beforeEach(async () => {
  vi.stubGlobal("indexedDB", new IDBFactory());
  window.localStorage.clear();
  mock.owner = a;
  mock.callbacks.clear();
  mock.discovery.mockClear();
  mock.getBrowser.mockReset().mockReturnValue({
    auth: {
      getUser: async () => ({
        data: { user: mock.owner ? { id: mock.owner } : null },
        error: null,
      }),
      onAuthStateChange: (callback: (event: string) => void) => {
        mock.callbacks.add(callback);
        return {
          data: {
            subscription: {
              unsubscribe: () => mock.callbacks.delete(callback),
            },
          },
        };
      },
    },
  });
  db = await openProgressDatabase();
});
afterEach(() => {
  stop?.();
  stop = undefined;
  db.close();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});
it("does not initialize auth or remote transport without explicit permission/reload hint", async () => {
  stop = startBrowserCloudProgress();
  await Promise.resolve();
  expect(mock.getBrowser).not.toHaveBeenCalled();
  expect(captureGameplayOwner()).toBeNull();
});
it("invalidates gameplay identity immediately on auth change, without refresh feedback loops", async () => {
  await writeProgressPermission(db, a, true);
  window.localStorage.setItem(CLOUD_RUNTIME_HINT, "1");
  stop = startBrowserCloudProgress();
  await vi.waitFor(() => expect(captureGameplayOwner()?.ownerId).toBe(a));
  const openings = mock.getBrowser.mock.calls.length;
  window.dispatchEvent(new Event("globeplay:account-progress-changed"));
  await Promise.resolve();
  expect(mock.getBrowser).toHaveBeenCalledTimes(openings);
  mock.owner = b;
  for (const callback of [...mock.callbacks]) callback("SIGNED_IN");
  expect(captureGameplayOwner()).toBeNull();
  await vi.waitFor(() =>
    expect(mock.getBrowser.mock.calls.length).toBeGreaterThan(openings),
  );
  expect(await createAccountStore(db, b).readConsent()).toBe(false);
  expect(captureGameplayOwner()).toBeNull();
  stop();
  stop = undefined;
  expect(mock.callbacks.size).toBe(0);
});
it("persists actual offline interactions and delivers them once on reconnect", async () => {
  const network = vi.spyOn(navigator, "onLine", "get").mockReturnValue(true);
  await writeProgressPermission(db, a, true);
  window.localStorage.setItem(CLOUD_RUNTIME_HINT, "1");
  stop = startBrowserCloudProgress();
  await vi.waitFor(() => expect(captureGameplayOwner()?.ownerId).toBe(a));
  network.mockReturnValue(false);
  const event = {
    eventId: "33333333-3333-4333-8333-333333333333",
    countryId: "FRA",
    source: "search",
    occurredAt: "2026-10-03T12:00:00.000Z",
  };
  window.dispatchEvent(
    new CustomEvent("globeplay:account-interaction", {
      detail: { ownerId: a, event },
    }),
  );
  await vi.waitFor(async () =>
    expect(await createAccountStore(db, a).list()).toHaveLength(1),
  );
  expect(mock.discovery).not.toHaveBeenCalled();
  network.mockReturnValue(true);
  window.dispatchEvent(new Event("online"));
  await vi.waitFor(async () =>
    expect(await createAccountStore(db, a).list()).toHaveLength(0),
  );
  expect(mock.discovery).toHaveBeenCalledExactlyOnceWith(event);
});

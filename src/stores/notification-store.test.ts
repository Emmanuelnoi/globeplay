import { beforeEach, expect, it, vi } from "vitest";

const receipts = vi.hoisted(() => ({ read: vi.fn(), acknowledge: vi.fn() }));
vi.mock("@/lib/achievements/engine", () => ({
  readDeviceAchievementNotices: receipts.read,
  acknowledgeDeviceAchievementNotices: receipts.acknowledge,
}));
import { useNotificationStore } from "./notification-store";

beforeEach(() => {
  vi.clearAllMocks();
  receipts.read.mockResolvedValue([]);
  receipts.acknowledge.mockResolvedValue(undefined);
  useNotificationStore.setState({ items: [], pendingId: null, error: null });
});

it("deduplicates stable event keys and never silently drops queued achievements", () => {
  const store = useNotificationStore.getState();
  for (let i = 0; i < 30; ++i) {
    const input = {
      key: `achievement:${i}`,
      kind: "achievement" as const,
      title: "Earned",
      message: "Saved",
    };
    store.enqueue(input);
    store.enqueue(input);
  }
  expect(useNotificationStore.getState().items).toHaveLength(30);
});

it("hydrates durable receipts once and reconciles separately dismissed receipts", async () => {
  receipts.read.mockResolvedValue([
    { id: "gp6:first-country", name: "First discovery" },
  ]);
  const store = useNotificationStore.getState();
  store.enqueue({
    key: "download",
    kind: "info",
    title: "Ready",
    message: "Offline download complete",
  });
  await Promise.all([store.hydrateAchievements(), store.hydrateAchievements()]);
  expect(receipts.read).toHaveBeenCalledTimes(1);
  expect(useNotificationStore.getState().items.map((item) => item.key)).toEqual(
    ["download", "achievement:gp6:first-country"],
  );
  receipts.read.mockResolvedValue([]);
  await store.hydrateAchievements();
  expect(useNotificationStore.getState().items.map((item) => item.key)).toEqual(
    ["download"],
  );
});

it("keeps a failed dismissal visible and retries durable acknowledgement before removal", async () => {
  const store = useNotificationStore.getState();
  store.enqueue({
    key: "achievement:gp6:first-country",
    kind: "achievement",
    title: "Earned",
    message: "Saved",
  });
  receipts.acknowledge.mockRejectedValueOnce(new Error("quota"));
  await store.acknowledge("achievement:gp6:first-country");
  expect(useNotificationStore.getState().items).toHaveLength(1);
  expect(useNotificationStore.getState().error).toContain("Retry");
  await store.acknowledge("achievement:gp6:first-country");
  expect(receipts.acknowledge).toHaveBeenLastCalledWith(["gp6:first-country"]);
  expect(useNotificationStore.getState().items).toEqual([]);
  expect(useNotificationStore.getState().error).toBeNull();
});

it("does not resurrect a notice from an older read while dismissing", async () => {
  let release!: (awards: { id: string; name: string }[]) => void;
  receipts.read.mockReturnValue(
    new Promise((resolve) => {
      release = resolve;
    }),
  );
  const store = useNotificationStore.getState();
  store.enqueue({
    key: "achievement:gp6:first-country",
    kind: "achievement",
    title: "Earned",
    message: "Saved",
  });
  const hydration = store.hydrateAchievements();
  await vi.waitFor(() => expect(receipts.read).toHaveBeenCalled());
  await store.acknowledge("achievement:gp6:first-country");
  release([{ id: "gp6:first-country", name: "First discovery" }]);
  await hydration;
  expect(useNotificationStore.getState().items).toEqual([]);
});

it("read failures retain earned notices and generic dismissal does not touch the database", async () => {
  const store = useNotificationStore.getState();
  store.enqueue({
    key: "saved",
    kind: "success",
    title: "Saved",
    message: "Saved locally",
  });
  receipts.read.mockRejectedValueOnce(new Error("unavailable"));
  await store.hydrateAchievements();
  expect(useNotificationStore.getState().items).toHaveLength(1);
  await store.acknowledge("saved");
  expect(receipts.acknowledge).not.toHaveBeenCalled();
  expect(useNotificationStore.getState().items).toEqual([]);
});

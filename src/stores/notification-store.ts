import { create } from "zustand";

export type NotificationInput = {
  key: string;
  title: string;
  message: string;
  kind: "info" | "success" | "achievement";
};
export type WorkspaceNotification = NotificationInput & { id: string };

let readGeneration = 0;
let hydration: Promise<void> | null = null;

export const useNotificationStore = create<{
  items: WorkspaceNotification[];
  pendingId: string | null;
  error: string | null;
  enqueue(input: NotificationInput): void;
  acknowledge(id: string): Promise<void>;
  hydrateAchievements(): Promise<void>;
}>((set, get) => ({
  items: [],
  pendingId: null,
  error: null,
  enqueue(input) {
    // Stable keys deduplicate repeated effects and cross-mode events. No timer
    // or bounded queue may silently evict an earned achievement.
    if (get().items.some((item) => item.key === input.key)) return;
    set((state) => ({ items: [...state.items, { ...input, id: input.key }] }));
  },
  async acknowledge(id) {
    const item = get().items.find((notice) => notice.id === id);
    if (!item || get().pendingId) return;
    ++readGeneration;
    set({ pendingId: id, error: null });
    try {
      if (item.kind === "achievement") {
        const achievementId = item.key.replace(/^achievement:/, "");
        const { acknowledgeDeviceAchievementNotices } =
          await import("@/lib/achievements/engine");
        await acknowledgeDeviceAchievementNotices([achievementId]);
      }
      // Commit the durable acknowledgement before removing the visible notice.
      ++readGeneration;
      set((state) => ({
        items: state.items.filter((notice) => notice.id !== id),
        error: null,
      }));
    } catch {
      set({
        error:
          "Couldn’t save dismissal. Your achievement is still saved. Retry dismissing this notice.",
      });
    } finally {
      set({ pendingId: null });
    }
  },
  hydrateAchievements() {
    if (hydration) return hydration;
    const generation = ++readGeneration;
    hydration = (async () => {
      try {
        const { readDeviceAchievementNotices } =
          await import("@/lib/achievements/engine");
        const awards = await readDeviceAchievementNotices();
        if (generation !== readGeneration) return;
        const keys = new Set(awards.map((award) => `achievement:${award.id}`));
        set((state) => ({
          items: state.items.filter(
            (item) => item.kind !== "achievement" || keys.has(item.key),
          ),
        }));
        for (const award of awards) {
          get().enqueue({
            key: `achievement:${award.id}`,
            kind: "achievement",
            title: "Achievement unlocked",
            message: `${award.name} · saved on this device`,
          });
        }
      } catch {
        // An unavailable local database must not remove already visible notices
        // or interrupt gameplay. The next focus/progress event can retry.
      } finally {
        hydration = null;
      }
    })();
    return hydration;
  },
}));

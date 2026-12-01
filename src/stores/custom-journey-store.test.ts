import { describe, expect, it, vi } from "vitest";
import { createCustomJourneyStore } from "./custom-journey-store";
import { emptyJourney } from "@/lib/custom-journey/model";
import type { JourneySnapshot } from "@/lib/custom-journey/repository";
const ids = ["FRA", "JPN", "BRA"];
function memory() {
  let token: string | null = null;
  let record = emptyJourney("device");
  return {
    load: vi.fn(async () => ({ record, token, repaired: false })),
    save: vi.fn(async (next: typeof record, expected: string | null) => {
      if (token !== expected) return { status: "conflict" as const };
      record = { ...next, revision: next.revision + 1 };
      token = JSON.stringify(record);
      return { status: "saved" as const, record, token };
    }),
  };
}
describe("custom journey durable transitions", () => {
  it("saves rapid edits, refuses two-country Start and restores draft/active/complete phases", async () => {
    const repo = memory();
    const store = createCustomJourneyStore("device", repo);
    await store.getState().load();
    store.getState().edit(ids.slice(0, 2));
    store.getState().start();
    expect(store.getState().record.phase).toBe("draft");
    store.getState().edit(ids);
    store.getState().start();
    store.getState().next();
    await vi.waitFor(() => expect(store.getState().status).toBe("saved"));
    const restored = createCustomJourneyStore("device", repo);
    await restored.getState().load();
    expect(restored.getState().record).toMatchObject({
      phase: "active",
      index: 1,
      countries: ids,
    });
    restored.getState().next();
    restored.getState().next();
    await vi.waitFor(() => expect(restored.getState().status).toBe("saved"));
    const complete = createCustomJourneyStore("device", repo);
    await complete.getState().load();
    expect(complete.getState().record.phase).toBe("complete");
    complete.getState().edit([...ids].reverse());
    complete.getState().start();
    expect(complete.getState().record).toMatchObject({
      countries: [...ids].reverse(),
      phase: "active",
      index: 0,
    });
  });
  it("retains unsaved work through denied reads/writes and retries without adopting saved work", async () => {
    const repo = memory();
    repo.load.mockRejectedValueOnce(new Error("denied"));
    const store = createCustomJourneyStore("device", repo);
    await store.getState().load();
    store.getState().edit(ids);
    expect(store.getState().dirty).toBe(true);
    await store.getState().retry();
    expect(store.getState().status).toBe("saved");
    repo.save.mockRejectedValueOnce(new Error("quota"));
    store.getState().start();
    await vi.waitFor(() => expect(store.getState().status).toBe("error"));
    expect(store.getState().record.phase).toBe("active");
    await store.getState().retry();
    expect(store.getState().dirty).toBe(false);
  });
  it("keeps late loads and saves in their original owner session", async () => {
    let finish!: (value: JourneySnapshot) => void;
    const a = createCustomJourneyStore("device", {
      ...memory(),
      load: () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    });
    const pending = a.getState().load();
    const owner = "account:11111111-1111-4111-8111-111111111111";
    const b = createCustomJourneyStore(owner, {
      ...memory(),
      load: async () => ({
        record: emptyJourney(owner),
        token: null,
        repaired: false,
      }),
    });
    await b.getState().load();
    finish({
      record: { ...emptyJourney("device"), countries: ids, phase: "active" },
      token: "old",
      repaired: false,
    });
    await pending;
    expect(b.getState().record.countries).toEqual([]);
    expect(b.getState().record.owner).toBe(owner);
  });
  it("ignores a stale tab check that overlaps this tab's save", async () => {
    const repo = memory();
    const store = createCustomJourneyStore("device", repo);
    await store.getState().load();
    let finish!: (value: JourneySnapshot) => void;
    repo.load.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    );
    const check = store.getState().check();
    store.getState().edit(ids);
    await vi.waitFor(() => expect(store.getState().status).toBe("saved"));
    finish({ record: emptyJourney("device"), token: null, repaired: false });
    await check;
    expect(store.getState().status).toBe("saved");
    expect(store.getState().record.countries).toEqual(ids);
  });
});

import { createStore } from "zustand/vanilla";
import {
  emptyJourney,
  validStops,
  type CustomJourney,
} from "@/lib/custom-journey/model";
import {
  loadCustomJourney,
  saveCustomJourney,
} from "@/lib/custom-journey/repository";

type Repository = {
  load: typeof loadCustomJourney;
  save: typeof saveCustomJourney;
};
export type JourneyState = {
  record: CustomJourney;
  status: "loading" | "saved" | "saving" | "error" | "conflict";
  loaded: boolean;
  dirty: boolean;
  review: boolean;
  recovered: string[] | null;
  load(): Promise<void>;
  edit(ids: readonly string[]): void;
  start(): void;
  next(): void;
  visit(index: number): void;
  retry(): Promise<void>;
  reload(): Promise<void>;
  check(): Promise<void>;
  recover(): void;
};
export function createCustomJourneyStore(
  owner: string,
  repository: Repository = { load: loadCustomJourney, save: saveCustomJourney },
) {
  let token: string | null = null;
  let serial = 0;
  let flushing = false;
  let checking = false;
  let loading: Promise<void> | undefined;
  const store = createStore<JourneyState>()((set, get) => {
    const flush = async () => {
      if (flushing || !get().loaded || get().status === "conflict") return;
      flushing = true;
      try {
        while (get().dirty) {
          const version = serial;
          const record = get().record;
          set({ status: "saving" });
          const result = await repository.save(record, token);
          if (result.status === "conflict") {
            set({ status: "conflict" });
            break;
          }
          token = result.token;
          const dirty = serial !== version;
          set({
            record: dirty
              ? { ...get().record, revision: result.record.revision }
              : result.record,
            dirty,
            status: dirty ? "saving" : "saved",
          });
          if (typeof window !== "undefined")
            window.dispatchEvent(
              new CustomEvent("globeplay:custom-journey-saved", {
                detail: { owner },
              }),
            );
        }
      } catch {
        set({ status: "error" });
      } finally {
        flushing = false;
      }
    };
    const change = (record: CustomJourney) => {
      if (!get().loaded && get().status === "loading") return;
      serial++;
      set({ record, dirty: true, review: false });
      void flush();
    };
    return {
      record: emptyJourney(owner),
      status: "loading",
      loaded: false,
      dirty: false,
      review: false,
      recovered: null,
      async load() {
        if (get().loaded) return;
        if (loading) return loading;
        loading = (async () => {
          try {
            const saved = await repository.load(owner);
            token = saved.token;
            if (get().dirty) {
              set({
                loaded: true,
                status: saved.token === null ? "saved" : "conflict",
              });
              if (saved.token === null) await flush();
            } else
              set({
                record: saved.record,
                loaded: true,
                review: saved.repaired,
                status: "saved",
              });
          } catch {
            set({ status: "error" });
          } finally {
            loading = undefined;
          }
        })();
        return loading;
      },
      edit(ids) {
        change({
          ...get().record,
          countries: validStops([...ids]),
          phase: "draft",
          index: 0,
        });
      },
      start() {
        if (get().record.countries.length >= 3)
          change({ ...get().record, phase: "active", index: 0 });
      },
      next() {
        const record = get().record;
        if (record.phase !== "active") return;
        change(
          record.index === record.countries.length - 1
            ? { ...record, phase: "complete" }
            : { ...record, index: record.index + 1 },
        );
      },
      visit(index) {
        const record = get().record;
        if (
          record.phase === "active" &&
          Number.isInteger(index) &&
          index >= 0 &&
          index < record.countries.length
        )
          change({ ...record, index });
      },
      async retry() {
        if (!get().loaded) await get().load();
        else if (get().dirty) await flush();
        else await get().check();
      },
      async reload() {
        if (flushing || checking) return;
        checking = true;
        const version = serial;
        try {
          const saved = await repository.load(owner);
          if (serial !== version || flushing) {
            set({ status: "conflict" });
            return;
          }
          const recovered =
            get().dirty || get().status === "conflict"
              ? [...get().record.countries]
              : get().recovered;
          serial++;
          token = saved.token;
          set({
            record: saved.record,
            status: "saved",
            loaded: true,
            dirty: false,
            review: saved.repaired,
            recovered,
          });
        } catch {
          set({ status: "error" });
        } finally {
          checking = false;
        }
      },
      async check() {
        if (
          !get().loaded ||
          flushing ||
          checking ||
          get().status === "conflict"
        )
          return;
        checking = true;
        const expected = token;
        const version = serial;
        try {
          const saved = await repository.load(owner);
          if (flushing || serial !== version || token !== expected) return;
          if (token !== saved.token) set({ status: "conflict" });
          else if (!get().dirty) set({ status: "saved" });
        } catch {
          if (!flushing && serial === version && token === expected)
            set({ status: "error" });
        } finally {
          checking = false;
        }
      },
      recover() {
        if (get().recovered) {
          const ids = get().recovered!;
          set({ recovered: null });
          get().edit(ids);
        }
      },
    };
  });
  return store;
}
const sessions = new Map<string, ReturnType<typeof createCustomJourneyStore>>();
/** In-memory recovery is retained for its original owner across mode/identity changes. */
export function customJourneySession(owner: string) {
  let store = sessions.get(owner);
  if (!store) {
    store = createCustomJourneyStore(owner);
    sessions.set(owner, store);
    store.subscribe(() => {
      if (typeof window !== "undefined")
        window.dispatchEvent(new Event("globeplay:custom-journey-changed"));
    });
  }
  return store;
}
export function hasUnsavedCustomJourneys() {
  return [...sessions.values()].some((store) => store.getState().dirty);
}

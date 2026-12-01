import { beforeEach, describe, expect, it, vi } from "vitest";
import { loadGeographyLayer } from "@/lib/geography/loader";
import equator from "@/lib/geography/data/equator";
import climate from "@/lib/geography/data/climate";
import { useDiscoveryStore } from "./discovery-store";
import {
  connectGeographyPreferences,
  GEOGRAPHY_PREFERENCES_KEY,
  useGeographyLayerStore as store,
} from "./geography-layer-store";
vi.mock("@/lib/geography/loader", () => ({ loadGeographyLayer: vi.fn() }));
beforeEach(() => {
  store.setState({
    selected: [],
    layers: {},
    expanded: false,
    storageUnavailable: false,
  });
  vi.mocked(loadGeographyLayer)
    .mockReset()
    .mockImplementation(async (id) => (id === "climate" ? climate : equator));
  localStorage.clear();
});
describe("geography visual preferences", () => {
  it("isolates failed layers, supports retry and does not re-enable deselected in-flight data", async () => {
    vi.mocked(loadGeographyLayer).mockRejectedValueOnce(
      new Error("chunk failed"),
    );
    await store.getState().load("climate");
    expect(store.getState().layers.climate?.status).toBe("error");
    await store.getState().load("equator");
    expect(store.getState().layers.equator?.status).toBe("ready");
    await store.getState().load("climate");
    expect(store.getState().layers.climate?.status).toBe("ready");
    store.setState({ layers: {} });
    let finish!: (value: typeof equator) => void;
    vi.mocked(loadGeographyLayer).mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    );
    store.getState().toggle("equator");
    store.getState().clear();
    finish(equator);
    await vi.waitFor(() =>
      expect(store.getState().layers.equator?.status).toBe("ready"),
    );
    expect(store.getState().selected).toEqual([]);
  });
  it("salvages flags, persists only its visual key and avoids storage-event write loops", async () => {
    const getItem = vi.fn(() =>
      JSON.stringify({ version: 1, selected: ["equator", "bad"] }),
    );
    const setItem = vi.fn();
    const discoveries = useDiscoveryStore.getState().records;
    const connection = connectGeographyPreferences({ getItem, setItem });
    expect(store.getState().selected).toEqual(["equator"]);
    connection.refresh();
    expect(setItem).not.toHaveBeenCalled();
    store.getState().enable(["climate"]);
    await vi.waitFor(() =>
      expect(store.getState().layers.climate?.status).toBe("ready"),
    );
    expect(setItem).toHaveBeenLastCalledWith(
      GEOGRAPHY_PREFERENCES_KEY,
      JSON.stringify({ version: 1, selected: ["equator", "climate"] }),
    );
    expect(useDiscoveryStore.getState().records).toBe(discoveries);
    connection.dispose();
    setItem.mockClear();
    store.getState().clear();
    expect(setItem).not.toHaveBeenCalled();
  });
  it("keeps toggles usable when storage access is denied", async () => {
    const connection = connectGeographyPreferences({
      getItem: () => {
        throw new Error("denied");
      },
      setItem: () => {
        throw new Error("denied");
      },
    });
    store.getState().toggle("equator");
    await vi.waitFor(() =>
      expect(store.getState().layers.equator?.status).toBe("ready"),
    );
    expect(store.getState().selected).toEqual(["equator"]);
    expect(store.getState().storageUnavailable).toBe(true);
    connection.dispose();
  });
});

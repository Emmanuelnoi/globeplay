import { describe, expect, it } from "vitest";
import { EXPEDITION_CATALOG, expeditionRepository } from "./catalog";
import { expeditionSchema, MAX_PACK_BYTES } from "./contracts";
import { evaluateTask } from "./task-registry";

describe("bundled launch expedition content", () => {
  it("ships five isolated validated packs with the specified stop counts", async () => {
    expect(EXPEDITION_CATALOG).toHaveLength(5);
    const lengths = [7, 6, 6, 5, 6];
    const types = new Set<string>();
    for (const [index, entry] of EXPEDITION_CATALOG.entries()) {
      const result = await expeditionRepository.load(
        entry.id,
        entry.contentVersion,
      );
      expect(result.status).toBe("ready");
      if (result.status !== "ready")
        throw new Error(`${entry.id}: ${result.reason}`);
      const pack = expeditionSchema.parse(result.pack);
      expect(pack.stops).toHaveLength(lengths[index]);
      expect(pack.title).toBe(entry.title);
      expect(pack.learningObjective).toBe(entry.learningObjective);
      expect(
        new TextEncoder().encode(JSON.stringify(pack)).byteLength,
      ).toBeLessThan(MAX_PACK_BYTES);
      expect(pack.offlineAssets).toEqual([]);
      expect(pack.stamp.description).toBeTruthy();
      for (const stop of pack.stops) {
        expect(stop.story.split(/\s+/).length).toBeLessThanOrEqual(90);
        expect(stop.routeDescription).toBeTruthy();
        expect(stop.locationLabel).toBeTruthy();
        types.add(stop.task.type);
        const task = stop.task;
        const answer =
          task.type === "locate-country"
            ? task.answerCountryId
            : task.type === "order-places"
              ? task.answerOrder
              : task.answerId;
        expect(evaluateTask(task, answer)).toMatchObject({ correct: true });
      }
    }
    expect([...types].sort()).toEqual([
      "compare-insight",
      "locate-country",
      "multiple-choice",
      "order-places",
      "route-clue",
    ]);
  });

  it("records primary publishers, access dates and explicit unknown publication dates", async () => {
    const hosts = new Set([
      "whc.unesco.org",
      "ottawa.ca",
      "www.gov.br",
      "www.mfa.go.ke",
      "www.english.metro.tokyo.lg.jp",
      "www.nca.gov.au",
      "www.aboutswitzerland.eda.admin.ch",
      "www.bmeia.gv.at",
      "www.caa-mna.sm",
      "www.noaa.gov",
      "oceanservice.noaa.gov",
      "www.rmg.co.uk",
    ]);
    for (const entry of EXPEDITION_CATALOG) {
      const result = await expeditionRepository.load(entry.id);
      if (result.status !== "ready") throw new Error(entry.id);
      for (const source of result.pack.sources) {
        expect(hosts.has(new URL(source.url).hostname)).toBe(true);
        expect(source.publisher).toBeTruthy();
        expect(source.accessedOn).toBe("2026-10-04");
        expect(source.publishedOn).toMatch(/^(?:undated|\d{4}-\d{2}-\d{2})$/);
      }
    }
  });

  it("frames artificial clock offsets and marker measurements honestly", async () => {
    const time = await expeditionRepository.load("time-zone-chase");
    if (time.status !== "ready") throw new Error("time-zone-chase");
    expect(time.pack.stops[0].story).toContain("hypothetical");
    expect(time.pack.stops[0].story).toContain(
      "not a country's current time zone",
    );
    const climate = await expeditionRepository.load("climate-lines");
    if (climate.status !== "ready") throw new Error("climate-lines");
    const task = climate.pack.stops[2].task;
    expect(task.type).toBe("compare-insight");
    if (task.type !== "compare-insight") throw new Error("comparison task");
    expect(task.measurements?.map((row) => row.value)).toEqual([27, 45]);
    expect(climate.pack.stops[2].story).toContain("not country averages");
  });
});

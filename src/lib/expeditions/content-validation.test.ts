import { expect, it } from "vitest";
import { EXPEDITION_CATALOG } from "./catalog";
import { expeditionSchema } from "./contracts";
import {
  catalogDependencyIssues,
  releaseContentIssues,
} from "./content-validation";

async function fixture() {
  return expeditionSchema.parse(await EXPEDITION_CATALOG[0].load());
}
it("accepts launch metadata but rejects incomplete release evidence and unsupported scoring", async () => {
  const pack = await fixture();
  expect(releaseContentIssues(pack)).toEqual([]);
  pack.sources[0].publisher = undefined;
  pack.stamp.description = undefined;
  pack.stops[0].locationLabel = undefined;
  pack.stops[0].task.points = 999;
  expect(releaseContentIssues(pack)).toHaveLength(4);
});
it("rejects source date inversions and missing route legs", async () => {
  const pack = await fixture();
  pack.sources[0].publishedOn = "2099-01-01";
  pack.stops[1].routeFromStopId = undefined;
  expect(releaseContentIssues(pack)).toHaveLength(2);
});
it("detects missing prerequisites, duplicate catalog IDs and cross-pack cycles", async () => {
  const pack = await fixture();
  const second = { ...pack, id: "second", prerequisiteIds: [pack.id] };
  expect(catalogDependencyIssues([pack, second])).toEqual([]);
  expect(catalogDependencyIssues([pack, pack])).toContain(
    "Duplicate catalog pack ID",
  );
  expect(
    catalogDependencyIssues([{ ...pack, prerequisiteIds: ["missing"] }]),
  ).toContain("Missing prerequisite missing");
  expect(
    catalogDependencyIssues([
      { ...pack, prerequisiteIds: [second.id] },
      second,
    ]).some((issue) => issue.startsWith("Prerequisite cycle")),
  ).toBe(true);
});

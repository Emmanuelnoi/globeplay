// @vitest-environment node
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  COUNTRY_CATALOG,
  resolveCountry,
} from "@/lib/countries/country-catalog";
import { parseCountryGeometry } from "./globe-country-geometry";
import { GlobeCountryIndex } from "./globe-country-index";

describe("picking evaluation", () => {
  it("measures indexed polygon queries and audits the packaged GPU-ID candidate", () => {
    const start = performance.now();
    const index = new GlobeCountryIndex(
      parseCountryGeometry(
        JSON.parse(readFileSync("public/data/world-50m.topo.json", "utf8")),
      ),
    );
    const constructionMs = performance.now() - start;
    const samples: number[] = [];
    for (let i = 0; i < 1000; i++)
      index.findCountry(((i * 137.508) % 360) - 180, ((i * 47.137) % 180) - 90);
    for (let i = 0; i < 10000; i++) {
      const start = performance.now();
      index.findCountry(((i * 137.508) % 360) - 180, ((i * 47.137) % 180) - 90);
      samples.push(performance.now() - start);
    }
    samples.sort((a, b) => a - b);
    const lookup = JSON.parse(
      readFileSync("public/assets/geo/country-id-lookup.json", "utf8"),
    ) as { countries: Record<string, unknown> };
    const covered = new Set(
      Object.keys(lookup.countries).flatMap(
        (code) => resolveCountry(code)?.id ?? [],
      ),
    );
    const missing = COUNTRY_CATALOG.filter(
      (country) => !covered.has(country.id),
    ).map((country) => country.id);
    console.info(
      JSON.stringify({
        constructionMs,
        queries: samples.length,
        queryP50Ms: samples[5000],
        queryP95Ms: samples[9500],
        queryMaxMs: samples.at(-1),
        gpuLookupEntries: Object.keys(lookup.countries).length,
        gpuLookupCanonicalCoverage: covered.size,
        gpuLookupMissingCatalogIds: missing,
      }),
    );
    expect(index.findCountry(2.35, 48.85)).toBe("FRA");
    expect(missing.length).toBeGreaterThan(0);
  });
});

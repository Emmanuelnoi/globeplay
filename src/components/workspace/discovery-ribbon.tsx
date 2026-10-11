"use client";

import { ArrowUpRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { COUNTRY_CATALOG } from "@/lib/countries/country-catalog";
import { useDiscoveryStore } from "@/stores/discovery-store";
import { useCountryStore } from "@/stores/country-store";
import { useLocalProgressStore } from "@/stores/local-progress-store";
import { CountrySearch } from "./country-search";

export function DiscoveryRibbon() {
  const records = useDiscoveryStore((state) => state.records);
  const loading = useLocalProgressStore((state) => state.status === "loading");
  const explored = COUNTRY_CATALOG.filter(
    (country) => records[country.id],
  ).length;
  const next = COUNTRY_CATALOG.find((country) => !records[country.id]);
  return (
    <div className="discovery-ribbon">
      <div className="discovery-search">
        <CountrySearch />
      </div>
      <section
        className="discovery-coverage"
        aria-label="Geographic discovery coverage"
        aria-busy={loading}
      >
        <div
          className="discovery-orbit"
          role="img"
          aria-label={
            loading
              ? "Opening discoveries"
              : `${explored} of ${COUNTRY_CATALOG.length} countries explored`
          }
        >
          <svg viewBox="0 0 80 80" aria-hidden="true">
            <circle className="orbit-track" cx="40" cy="40" r="34" />
            <circle
              className="orbit-value"
              cx="40"
              cy="40"
              r="34"
              pathLength="100"
              strokeDasharray={`${loading ? 0 : (explored / COUNTRY_CATALOG.length) * 100} 100`}
            />
          </svg>
          <span>{loading ? "…" : explored}</span>
        </div>
        <div className="discovery-orbit-copy">
          <span>Explored</span>
          <strong>
            {loading ? "Opening…" : `of ${COUNTRY_CATALOG.length} countries`}
          </strong>
          <Button
            variant="secondary"
            disabled={loading || !next}
            onClick={() => {
              if (next)
                useCountryStore
                  .getState()
                  .selectCountry(next.id, true, "search");
            }}
          >
            <span>{next ? "Discover next" : "All explored"}</span>
            <Icon icon={ArrowUpRight} size={16} />
          </Button>
        </div>
      </section>
    </div>
  );
}

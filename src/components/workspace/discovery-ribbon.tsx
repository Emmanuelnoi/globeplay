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
        <div className="discovery-orbit-copy">
          <strong>
            {loading
              ? "Opening…"
              : `${explored} / ${COUNTRY_CATALOG.length} explored`}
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

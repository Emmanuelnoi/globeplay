"use client";
import { Button } from "@/components/ui/button";
import type { GeographyLayerId } from "@/lib/geography/contracts";

export function expeditionLayerIds(packId: string): GeographyLayerId[] {
  return packId === "climate-lines"
    ? ["equator", "climate"]
    : packId === "time-zone-chase"
      ? ["time"]
      : [];
}
export function ExploreLayersAction({
  packId,
  busy,
}: {
  packId: string;
  busy?: boolean;
}) {
  const ids = expeditionLayerIds(packId);
  if (!ids.length) return null;
  return (
    <Button
      disabled={busy}
      onClick={() =>
        window.dispatchEvent(
          new CustomEvent("globeplay:explore-layers", { detail: { ids } }),
        )
      }
    >
      Explore layers
    </Button>
  );
}

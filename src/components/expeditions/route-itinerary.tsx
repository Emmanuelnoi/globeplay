import type { Expedition } from "@/lib/expeditions/contracts";
import type { Journey } from "@/lib/expeditions/journey";
import { journeyRoutePresentation } from "@/lib/expeditions/route-presentation";

export function RouteItinerary({
  pack,
  journey = null,
  owner,
  preview = false,
  onReview,
}: {
  pack: Expedition;
  journey?: Journey | null;
  owner: string;
  preview?: boolean;
  onReview?: (index: number) => void;
}) {
  const presentation = journeyRoutePresentation(
    pack,
    journey,
    owner,
    "text",
    preview,
  );
  return (
    <details className="route-itinerary">
      <summary>
        Route itinerary ·{" "}
        {preview
          ? `${pack.stops.length} stops`
          : `Stop ${presentation?.scene.progress.current ?? 1} of ${pack.stops.length}`}
      </summary>
      {presentation ? (
        <>
          <ol aria-label="Route itinerary">
            {presentation.itinerary.map((item) => (
              <li
                key={item.ordinal}
                data-route-state={item.state}
                data-revealed={item.revealed}
                aria-current={item.state === "Current" ? "step" : undefined}
              >
                <span className="route-itinerary-marker" aria-hidden="true">
                  {item.ordinal}
                </span>
                {onReview && item.reviewIndex !== undefined ? (
                  <button
                    type="button"
                    aria-label={`Review stop ${item.ordinal}: ${item.title}`}
                    onClick={() => onReview(item.reviewIndex!)}
                  >
                    {item.title}
                  </button>
                ) : (
                  <span>{item.title}</span>
                )}
                <span className="route-itinerary-state">
                  {item.state}
                  {item.state === "Current" && item.revealed
                    ? " · Revealed"
                    : ""}
                </span>
              </li>
            ))}
          </ol>
          <p className="route-itinerary-description">
            {presentation.description}
          </p>
        </>
      ) : (
        <p>
          Route details are unavailable until saved progress can be validated.
        </p>
      )}
    </details>
  );
}

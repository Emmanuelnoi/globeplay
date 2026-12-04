import { choice, pack, source, stops, taskBase } from "./authoring";
import { EDITORIAL_RECORDS } from "./editorial-records";
const sources = [
  source(
    "climate",
    "Climate Zones",
    "NOAA JetStream",
    "https://www.noaa.gov/jetstream/global/climate-zones",
  ),
  source(
    "coordinates",
    "What is longitude?",
    "NOAA National Ocean Service",
    "https://oceanservice.noaa.gov/facts/longitude.html",
  ),
];
export default pack(
  {
    id: "climate-lines",
    review: EDITORIAL_RECORDS["climate-lines"],
    title: "Climate Lines",
    learningObjective:
      "Use latitude and elevation to reason about broad climate patterns without assigning one climate to an entire country.",
    topic: "climate",
    difficulty: "intermediate",
    durationMinutes: 10,
    stamp: {
      id: "climate-lines",
      title: "Latitude Reader",
      mark: "climate",
      description:
        "Five parallel latitude strokes intersecting a mountain triangle.",
    },
  },
  sources,
  stops([
    {
      id: "equator",
      countryId: "KEN",
      title: "Kenya: start near the equator",
      latitude: 0,
      longitude: 37,
      routeDescription:
        "Begin at a representative equatorial point in Kenya, 0° latitude.",
      story:
        "Follow a climate transect, not a weather forecast. Moist tropical climates occur around the equator. Countries contain many landscapes, so these representative markers do not label a whole country with one climate.",
      task: choice(
        "Our marker has latitude 0°. Where is it relative to the equator?",
        [
          ["north", "North of the equator"],
          ["south", "South of the equator"],
          ["equator", "On the equator"],
        ],
        "equator",
        "The equator is 0° latitude. Positive and negative latitudes indicate north and south. This marker is in Kenya; its position does not assign one climate to the whole country.",
        ["coordinates"],
        "The equator is the reference line from which latitude is measured.",
      ),
    },
    {
      id: "subtropics",
      countryId: "EGY",
      title: "Egypt: move into the subtropics",
      latitude: 27,
      longitude: 30,
      routeDescription:
        "Travel north from the equator to a representative Egyptian marker at 27° N.",
      story:
        "At 27° north, consider the dry-climate belt described by NOAA. Its pattern is broad, not universal. Local rainfall and terrain still matter.",
      task: choice(
        "In a simplified example, annual rainfall is 300 mm and potential water loss from evaporation and plants is 1,200 mm. What makes this a dry-climate pattern?",
        [
          ["same", "Rainfall and potential water loss are equal"],
          ["dry", "Potential water loss exceeds rainfall"],
          ["wet", "Rainfall exceeds potential water loss"],
        ],
        "dry",
        "Here, potential water loss (1,200 mm) exceeds rainfall (300 mm). That imbalance illustrates NOAA’s dry-climate definition; the numbers are exercise data, not measurements for Egypt.",
        ["climate"],
        "Compare water lost with water received.",
      ),
    },
    {
      id: "midlatitudes",
      countryId: "FRA",
      title: "France: compare latitude markers",
      latitude: 45,
      longitude: 2,
      routeDescription:
        "Travel northwest to a representative marker in metropolitan France at 45° N.",
      story:
        "The marker now lies farther north. Compare the two supplied latitudes before drawing a broad climate inference. These values describe our authored markers, not country averages.",
      task: {
        ...taskBase(
          "Which marker is farther from the equator?",
          "45° N is farther from 0° than 27° N. Latitude helps organize broad climate patterns, but does not determine climate alone.",
          ["climate", "coordinates"],
          "Compare each number's distance from zero.",
        ),
        type: "compare-insight",
        countryIds: ["EGY", "FRA"],
        metric: "Authored marker latitude, north of the equator",
        measurements: [
          { countryId: "EGY", label: "Egypt marker", value: 27, unit: "° N" },
          { countryId: "FRA", label: "France marker", value: 45, unit: "° N" },
        ],
        options: [
          { id: "france", label: "France marker, 45° N" },
          { id: "egypt", label: "Egypt marker, 27° N" },
        ],
        answerId: "france",
      },
    },
    {
      id: "high-latitude",
      countryId: "NOR",
      title: "Norway: test the high-latitude idea",
      latitude: 69,
      longitude: 23,
      routeDescription:
        "Travel northeast to a representative northern Norway marker at 69° N.",
      story:
        "Farther north, examine the polar category rather than assuming every northern place is polar. Oceans and other factors affect local conditions.",
      task: choice(
        "For this exercise, use NOAA’s polar rule: the warmest month averages below 10°C. Which site meets that rule?",
        [
          ["cold", "Site A: warmest month averages 8°C"],
          ["hot", "Site B: warmest month averages 12°C"],
          ["fixed", "Site C: warmest month averages 18°C"],
        ],
        "cold",
        "Only Site A has its warmest month below 10°C. The exercise values describe hypothetical sites, not Norway as a whole. One cold winter month alone would not meet this rule.",
        ["climate"],
        "Compare each warmest-month average with the threshold. Below means strictly less than.",
      ),
    },
    {
      id: "highlands",
      countryId: "PER",
      title: "Peru: add elevation to the model",
      latitude: -13,
      longitude: -72,
      routeDescription:
        "Cross southwest to an Andean marker in Peru, south of the equator.",
      story:
        "Return toward low latitudes, but now consider mountains. Elevation can change climate over short distances. Latitude alone is not enough: the transect ends with a second dimension.",
      task: choice(
        "Two nearby places are both at 13° S. One is at sea level and the other is 3,000 m high. Which difference best explains a highland climate?",
        [
          ["latitude", "Distance from the equator"],
          ["hemisphere", "Northern versus Southern Hemisphere"],
          ["height", "Elevation"],
        ],
        "height",
        "NOAA identifies elevation as the basis of highland climates. This complements, rather than replaces, latitude.",
        ["climate"],
        "Think about height above sea level.",
        "route-clue",
      ),
    },
  ]),
);

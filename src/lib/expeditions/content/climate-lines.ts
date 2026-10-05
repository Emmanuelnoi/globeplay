import { choice, locate, pack, source, stops, taskBase } from "./authoring";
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
      task: locate(
        "Select Kenya, where this journey begins near the equator.",
        "KEN",
        "The authored starting marker is in Kenya at 0° latitude. This orientation task does not claim that every Kenyan location has a tropical climate.",
        ["climate", "coordinates"],
        "Look in East Africa.",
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
        "Which description characterizes a dry climate?",
        [
          ["dry", "Potential evaporation exceeds precipitation"],
          ["wet", "Rainfall is always greater than evaporation"],
          ["same", "Every month has the same weather"],
        ],
        "dry",
        "NOAA characterizes dry climates by potential evaporation and transpiration exceeding precipitation.",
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
        "In NOAA's polar category, how warm is the warmest month on average?",
        [
          ["cold", "Below 10°C (50°F)"],
          ["hot", "Above 30°C (86°F)"],
          ["fixed", "Exactly 20°C (68°F)"],
        ],
        "cold",
        "NOAA defines this category with the warmest month below 10°C. The marker is not a claim that all Norway has a polar climate.",
        ["climate"],
        "Even its warmest month stays cool.",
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
        "What additional factor explains highland climates?",
        [
          ["height", "Elevation"],
          ["border", "Number of neighboring countries"],
          ["name", "Length of the country name"],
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

import { choice, locate, pack, source, stops } from "./authoring";
import { EDITORIAL_RECORDS } from "./editorial-records";

const sources = [
  source(
    "petra",
    "Petra",
    "UNESCO World Heritage Centre",
    "https://whc.unesco.org/en/list/326/",
  ),
  source(
    "taj",
    "Taj Mahal",
    "UNESCO World Heritage Centre",
    "https://whc.unesco.org/en/list/252/",
  ),
  source(
    "wall",
    "The Great Wall",
    "UNESCO World Heritage Centre",
    "https://whc.unesco.org/en/list/438/",
  ),
  source(
    "reef",
    "Great Barrier Reef",
    "UNESCO World Heritage Centre",
    "https://whc.unesco.org/en/list/154/",
  ),
  source(
    "serengeti",
    "Serengeti National Park",
    "UNESCO World Heritage Centre",
    "https://whc.unesco.org/en/list/156/",
  ),
  source(
    "iguazu",
    "Iguazu National Park",
    "UNESCO World Heritage Centre",
    "https://whc.unesco.org/en/list/303/",
  ),
  source(
    "machu",
    "Historic Sanctuary of Machu Picchu",
    "UNESCO World Heritage Centre",
    "https://whc.unesco.org/en/list/274/",
  ),
];
export default pack(
  {
    id: "wonders-of-the-world",
    review: EDITORIAL_RECORDS["wonders-of-the-world"],
    title: "Wonders of the World",
    learningObjective:
      "Connect seven cultural and natural landmarks to their countries and landscapes.",
    topic: "landmarks",
    difficulty: "introductory",
    durationMinutes: 14,
    stamp: {
      id: "wonders-route",
      title: "Landmark Pathfinder",
      mark: "landmark",
      description: "Seven points around a stepped landmark outline.",
    },
  },
  sources,
  stops([
    {
      id: "petra",
      countryId: "JOR",
      title: "Petra, Jordan",
      latitude: 30.33,
      longitude: 35.44,
      routeDescription: "Begin in southwest Asia at Petra in Jordan.",
      story:
        "Start with a place where architecture follows the landscape. At Petra, buildings were carved into rock as well as constructed beside it. Our atlas will follow this connection between place and form—not a ranked or official list of seven wonders.",
      task: locate(
        "Select the country containing Petra.",
        "JOR",
        "Petra is in Jordan. Its rock-cut structures show how people adapted building to their setting.",
        ["petra"],
        "Look in southwest Asia, near the eastern Mediterranean.",
      ),
    },
    {
      id: "taj",
      countryId: "IND",
      title: "Taj Mahal, India",
      latitude: 27.175,
      longitude: 78.042,
      routeDescription: "Travel east from Jordan to Agra in northern India.",
      story:
        "From rock-cut buildings, move to a marble monument in Agra. The Taj Mahal is a mausoleum: its purpose is remembrance. Notice how the route has crossed countries, while the task shifts from locating a place to interpreting its function.",
      task: choice(
        "What kind of monument is the Taj Mahal?",
        [
          ["fort", "Fortress"],
          ["palace", "Palace"],
          ["tomb", "Mausoleum"],
        ],
        "tomb",
        "The Taj Mahal is a mausoleum: a building containing a tomb. Its main purpose is remembrance, rather than defense or a royal residence. It stands in Agra, India.",
        ["taj"],
        "Think of a building made to commemorate someone who died.",
      ),
    },
    {
      id: "wall",
      countryId: "CHN",
      title: "Great Wall, China",
      latitude: 40.36,
      longitude: 116.02,
      routeDescription:
        "Continue northeast from India to the Great Wall in northern China.",
      story:
        "A landmark need not be a single building. The Great Wall is a defensive system stretching across northern China. Compare its extended form with the concentrated monument at Agra, then place that system on the globe.",
      task: locate(
        "Select the country containing the Great Wall.",
        "CHN",
        "The Great Wall is in China; it comprises fortifications rather than one isolated structure.",
        ["wall"],
        "Look in East Asia.",
      ),
    },
    {
      id: "reef",
      countryId: "AUS",
      title: "Great Barrier Reef, Australia",
      latitude: -18.3,
      longitude: 147.7,
      routeDescription:
        "Travel southeast to the reef off northeastern Australia.",
      story:
        "Cross into the Southern Hemisphere and trade built structures for a marine landscape. The Great Barrier Reef lies off Australia's northeast coast. Its setting reminds us that a country's important places can extend beyond its mainland shore.",
      task: choice(
        "The Great Barrier Reef lies off a country's northeast coast, southeast of China. Which country is it?",
        [
          ["philippines", "Philippines"],
          ["australia", "Australia"],
          ["indonesia", "Indonesia"],
        ],
        "australia",
        "UNESCO places the Great Barrier Reef off northeastern Australia.",
        ["reef"],
        "Follow the route southeast from East Asia.",
        "route-clue",
      ),
    },
    {
      id: "serengeti",
      countryId: "TZA",
      title: "Serengeti, Tanzania",
      latitude: -2.33,
      longitude: 34.83,
      routeDescription:
        "Travel west across the Indian Ocean to northern Tanzania.",
      story:
        "The next page of the atlas is grassland rather than coral. Serengeti National Park protects a savannah landscape in Tanzania. Here the landmark is a living ecosystem, not a structure; keep that distinction as you identify its country.",
      task: locate(
        "Select the country containing Serengeti National Park.",
        "TZA",
        "Serengeti National Park is in Tanzania. The broader ecosystem extends beyond the park.",
        ["serengeti"],
        "Look in East Africa, south of Kenya.",
      ),
    },
    {
      id: "iguazu",
      countryId: "ARG",
      title: "Iguazú, Argentina–Brazil border",
      latitude: -25.69,
      longitude: -54.44,
      routeDescription:
        "Cross west to South America and the Iguazú waterfalls on the Argentina–Brazil border.",
      story:
        "Now the route meets a shared landscape. Iguazú's waterfalls span the Argentina–Brazil border, with protected areas on both sides. The marker uses the Argentine park for orientation; it does not assign the whole waterfall system to one country.",
      task: choice(
        "Which pair of countries shares the Iguazú waterfall landscape?",
        [
          ["pair", "Argentina and Brazil"],
          ["other", "Argentina and Chile"],
          ["third", "Brazil and Peru"],
        ],
        "pair",
        "Iguazú spans the Argentina–Brazil border. UNESCO lists related protected parks on both sides.",
        ["iguazu"],
        "Look at the waterfall marker east of the Andes, near where two countries meet.",
      ),
    },
    {
      id: "machu",
      countryId: "PER",
      title: "Machu Picchu, Peru",
      latitude: -13.16,
      longitude: -72.545,
      routeDescription: "Travel northwest from Iguazú to the Andes in Peru.",
      story:
        "Finish where building and landscape meet again. Machu Picchu stands in a mountain setting in Peru. From Petra's rock to this Andean site, the journey has linked human landmarks, marine habitats, savannah and a shared waterfall to their geographic context.",
      task: choice(
        "Travel northwest from Iguazú to Machu Picchu, an Inca site in the Andes. Which country contains it?",
        [
          ["bolivia", "Bolivia"],
          ["ecuador", "Ecuador"],
          ["peru", "Peru"],
        ],
        "peru",
        "Machu Picchu is in Peru, in the Andean mountain landscape.",
        ["machu"],
        "Look on the Pacific side of South America, between Ecuador and Chile.",
        "route-clue",
      ),
    },
  ]),
);

export const contentVersion = "earth-games-v1";
export interface Source {
  title: string;
  url: string;
}
export interface Mystery {
  id: string;
  countryId: string;
  clues: readonly string[];
  explanation: string;
  revisitClue: string;
  objective: string;
  sources: readonly Source[];
}
const profile = (country: string): Source => ({
  title: `National Geographic Kids: ${country}`,
  url: `https://kids.nationalgeographic.com/geography/countries/article/${country.toLowerCase()}`,
});
/** Original clue wording. Source checks: 2026-10-27; independent editorial review pending. */
export const mysteries: readonly Mystery[] = [
  {
    id: "equator-coast",
    countryId: "KEN",
    clues: [
      "The equator passes through me.",
      "I have a coast on the Indian Ocean, in eastern Africa.",
      "Nairobi is my capital.",
    ],
    objective: "Combine latitude and coastline to narrow a location.",
    explanation:
      "Kenya crosses the equator and reaches the Indian Ocean. The first clue leaves many possibilities; the coast and region narrow them, and Nairobi identifies the country. A country can belong to both the northern and southern hemispheres.",
    revisitClue:
      "Which country with Nairobi as its capital has land on both sides of the equator?",
    sources: [
      profile("Kenya"),
      {
        title: "Kenya Embassy: location and geography",
        url: "https://www.kenyarep-jp.com/en/kenya/basic/",
      },
    ],
  },
  {
    id: "island-chain",
    countryId: "JPN",
    clues: [
      "I am an archipelago off the eastern edge of Asia.",
      "My currency is the yen.",
      "Tokyo is my capital.",
    ],
    objective: "Recognise an archipelago as a country made up of islands.",
    explanation:
      "Japan is an island chain east of mainland Asia. Archipelago describes a group of islands, not one continuous mainland. The yen and Tokyo distinguish Japan from other island countries in the region.",
    revisitClue:
      "Tokyo belongs to an archipelago east of mainland Asia. Which country is it?",
    sources: [profile("Japan")],
  },
  {
    id: "river-language",
    countryId: "BRA",
    clues: [
      "The Amazon is one of my major rivers.",
      "Portuguese is my official language.",
      "My capital is Brasília.",
    ],
    objective:
      "Use physical and human geography together rather than a regional language assumption.",
    explanation:
      "Brazil combines the Amazon river system with Portuguese as its official language and Brasília as its capital. A river clue alone need not identify a country: combine natural features with language and city clues.",
    revisitClue: "Which country links Brasília, Portuguese and the Amazon?",
    sources: [profile("Brazil")],
  },
  {
    id: "desert-river",
    countryId: "EGY",
    clues: [
      "The Nile is my major river, surrounded by desert landscapes.",
      "The pyramids at Giza are within my borders.",
      "My capital is Cairo.",
    ],
    objective: "Connect a river, a landmark and a city to the same country.",
    explanation:
      "Egypt's Nile provides a geographical thread through its desert landscape. Giza's pyramids and the capital Cairo locate the country more precisely. A famous river and a famous landmark can be clues to the same place.",
    revisitClue: "Which country connects Cairo and Giza with the Nile?",
    sources: [profile("Egypt")],
  },
  {
    id: "southern-reef",
    countryId: "AUS",
    clues: [
      "I lie in the Southern Hemisphere, between the Indian and Pacific oceans.",
      "The Great Barrier Reef is off my coast.",
      "Canberra is my capital.",
    ],
    objective:
      "Locate a country using hemisphere, surrounding oceans and a coastal feature.",
    explanation:
      "Australia sits south of the equator between the Indian and Pacific oceans. The Great Barrier Reef helps identify its coastline, while Canberra identifies the capital. Ocean and hemisphere clues establish a region before the final city clue.",
    revisitClue:
      "Which country south of the equator connects Canberra with the Great Barrier Reef?",
    sources: [
      profile("Australia"),
      {
        title: "Tourism Australia: location",
        url: "https://www.australia.com/en/facts-and-planning/about-australia/key-facts-about-australia.html",
      },
    ],
  },
];

/** Induced graph of these seven countries' mainland European land borders.
 * Omitted countries are outside this puzzle board, not claimed to lack borders.
 */
export const borderGraph: Readonly<Record<string, readonly string[]>> = {
  PRT: ["ESP"],
  ESP: ["PRT", "FRA"],
  FRA: ["ESP", "DEU", "CHE", "ITA"],
  DEU: ["FRA", "CHE", "AUT"],
  CHE: ["FRA", "DEU", "AUT", "ITA"],
  AUT: ["DEU", "CHE", "ITA"],
  ITA: ["FRA", "CHE", "AUT"],
};
export const borderSources: readonly Source[] = [
  {
    title: "CIA World Factbook: land boundaries (historical MIT mirror)",
    url: "https://start.csail.mit.edu/mirror/cia.gov/library/publications/the-world-factbook/fields/2096.html",
  },
];
export const borderPuzzles = [
  {
    id: "iberian-link",
    title: "Easy: Portugal to France",
    start: "PRT",
    goal: "FRA",
    explanation:
      "Portugal's only land neighbour is Spain. In this mainland puzzle, Spain connects Portugal to France.",
  },
  {
    id: "alpine-options",
    title: "Medium: Germany to Italy",
    start: "DEU",
    goal: "ITA",
    explanation:
      "Germany and Italy do not share a border. France, Switzerland and Austria each provide a two-move connection on this board. Several shortest routes can be equally valid.",
  },
  {
    id: "across-europe",
    title: "Harder: Portugal to Austria",
    start: "PRT",
    goal: "AUT",
    explanation:
      "First cross Spain to France, then reach Austria through Germany, Switzerland or Italy. Count border crossings, not the number of countries in the chain.",
  },
] as const;

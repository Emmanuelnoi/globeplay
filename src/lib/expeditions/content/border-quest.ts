import { choice, locate, order, pack, source, stops } from "./authoring";
import { EDITORIAL_RECORDS } from "./editorial-records";
const sources = [
  source(
    "swiss",
    "Geography",
    "Swiss Federal Department of Foreign Affairs",
    "https://www.aboutswitzerland.eda.admin.ch/en/geography",
    "2023-07-17",
  ),
  source(
    "austria",
    "Geography",
    "Austria Federal Ministry for European and International Affairs",
    "https://www.bmeia.gv.at/oev-wien/about-austria/geography",
  ),
  source(
    "san-marino",
    "About San Marino",
    "San Marino Civil Aviation Maritime Navigation and Homologation Authority",
    "https://www.caa-mna.sm/about-san-marino",
  ),
];
export default pack(
  {
    id: "border-quest",
    review: EDITORIAL_RECORDS["border-quest"],
    title: "Border Quest",
    learningObjective:
      "Distinguish direct land neighbors, a connected route, and an enclave using a European journey.",
    topic: "borders",
    difficulty: "intermediate",
    durationMinutes: 12,
    stamp: {
      id: "border-quest",
      title: "Neighbor Navigator",
      mark: "border",
      description:
        "An enclosed diamond within a chain of neighboring outlines.",
    },
  },
  sources,
  stops([
    {
      id: "germany",
      countryId: "DEU",
      title: "Germany: begin the neighbor chain",
      latitude: 48.0,
      longitude: 9.0,
      routeDescription: "Begin in southern Germany, north of Switzerland.",
      story:
        "Your route must connect neighbors rather than leap between unrelated places. Start in Germany and look for Switzerland, one of its land neighbors. The globe is a simplified atlas: the task concerns country adjacency, not legal border coordinates or travel permissions.",
      task: locate(
        "Starting in Germany, find the country to its south that also shares land borders with France and Italy.",
        "CHE",
        "Switzerland lists Germany among its five neighboring countries.",
        ["swiss"],
        "Look south of Germany, in central Europe.",
      ),
    },
    {
      id: "switzerland",
      countryId: "CHE",
      title: "Switzerland: choose a direct neighbor",
      latitude: 46.8,
      longitude: 8.2,
      routeDescription: "Move south from Germany into Switzerland.",
      story:
        "At Switzerland, separate a nearby country from a direct neighbor. The next stop is Austria, which shares a land boundary with Switzerland. A route can cross several countries, but each leg in this puzzle joins an adjacent pair.",
      task: choice(
        "Which destination is a direct land neighbor of Switzerland?",
        [
          ["czechia", "Czechia"],
          ["slovenia", "Slovenia"],
          ["austria", "Austria"],
        ],
        "austria",
        "Austria shares a land border with Switzerland. Czechia and Slovenia are nearby European countries, but neither directly touches Switzerland.",
        ["swiss"],
        "Look along Switzerland’s eastern edge for a shared boundary, rather than choosing any nearby country.",
        "route-clue",
      ),
    },
    {
      id: "austria",
      countryId: "AUT",
      title: "Austria: continue across the Alps",
      latitude: 47.2,
      longitude: 13.0,
      routeDescription: "Move east from Switzerland to Austria.",
      story:
        "The chain reaches Austria. To continue to Italy, choose a country that actually touches Austria rather than merely belongs to the same region. Our route lines summarize adjacency; they are not proposed roads or exact boundary traces.",
      task: choice(
        "Which of these countries shares a land border with Austria?",
        [
          ["croatia", "Croatia"],
          ["italy", "Italy"],
          ["france", "France"],
        ],
        "italy",
        "Italy shares a land border with Austria. France and Croatia do not; being in the same region does not make countries direct neighbors.",
        ["austria"],
        "The next leg goes south.",
      ),
    },
    {
      id: "italy",
      countryId: "ITA",
      title: "Italy: find the enclosed state",
      latitude: 43.9,
      longitude: 12.2,
      routeDescription:
        "Move south from Austria into Italy, then orient near San Marino.",
      story:
        "A different border relationship is coming next. San Marino is a sovereign state surrounded by Italy. An enclave is not simply a small city inside a large country: this stop asks you to distinguish the country from its surrounding neighbor.",
      task: locate(
        "Find the independent republic on Mount Titano, surrounded by north-central Italy.",
        "SMR",
        "San Marino is a country surrounded by Italy. The searchable list provides an equivalent path for its small outline.",
        ["san-marino"],
        "Its capital shares its name with the country. Use country search if the small outline is difficult to select.",
      ),
    },
    {
      id: "san-marino",
      countryId: "SMR",
      title: "San Marino: understand an enclave",
      latitude: 43.94,
      longitude: 12.45,
      routeDescription: "Enter San Marino, surrounded by north-central Italy.",
      story:
        "Inside the surrounding Italian landscape, the route reaches San Marino. Its only land neighbor is Italy. The next leg returns to the surrounding country, making the enclosed relationship visible without implying that San Marino is part of Italy.",
      task: choice(
        "If you cross any part of San Marino’s land border, which country do you enter?",
        [
          ["italy", "Italy"],
          ["austria", "Austria"],
          ["germany", "Germany"],
        ],
        "italy",
        "San Marino is surrounded by Italy; it remains a separate sovereign state.",
        ["san-marino"],
        "Recall the surrounding country from the previous stop: an enclave has the same neighbor all the way around.",
      ),
    },
    {
      id: "return-italy",
      countryId: "ITA",
      title: "Italy: reconstruct the connected route",
      latitude: 44.1,
      longitude: 12.2,
      routeDescription:
        "Return from San Marino to its surrounding country, Italy.",
      story:
        "The final page brings the chain together. Direct neighbors explain each connection, while San Marino adds the idea of an enclosed state. Rebuild the middle route from Switzerland through Austria to Italy; do not confuse route order with a ranking of countries.",
      task: order(
        "Order the middle three countries as visited in this expedition.",
        [
          ["italy", "ITA", "Italy"],
          ["switzerland", "CHE", "Switzerland"],
          ["austria", "AUT", "Austria"],
        ],
        ["switzerland", "austria", "italy"],
        "The authored chain goes Switzerland → Austria → Italy. The first pair and second pair both share land boundaries.",
        ["swiss", "austria"],
        "Austria connects the first and last countries in this sequence.",
      ),
    },
  ]),
);

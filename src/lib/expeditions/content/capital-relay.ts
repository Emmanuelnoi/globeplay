import { choice, locate, order, pack, source, stops } from "./authoring";
import { EDITORIAL_RECORDS } from "./editorial-records";
const sources = [
  source(
    "ottawa",
    "Why Ottawa?",
    "City of Ottawa",
    "https://ottawa.ca/en/business/economic-development-services/economic-development/why-ottawa",
  ),
  source(
    "brasilia",
    "Brasília – DF",
    "Government of Brazil",
    "https://www.gov.br/g20/pt-br/sobre-o-g20/cidades-sede/brasilia-df",
  ),
  source(
    "paris",
    "Paris, Banks of the Seine",
    "UNESCO World Heritage Centre",
    "https://whc.unesco.org/en/list/600/",
  ),
  source(
    "nairobi",
    "Kenya",
    "Kenya Ministry of Foreign Affairs",
    "https://www.mfa.go.ke/kenya",
  ),
  source(
    "tokyo",
    "Tokyo's History, Geography, and Population",
    "Tokyo Metropolitan Government",
    "https://www.english.metro.tokyo.lg.jp/w/000-101-007591",
  ),
  source(
    "canberra",
    "Canberra's history",
    "Australia National Capital Authority",
    "https://www.nca.gov.au/education/canberras-history",
  ),
];
export default pack(
  {
    id: "capital-relay",
    review: EDITORIAL_RECORDS["capital-relay"],
    title: "Capital Relay",
    learningObjective:
      "Match six capitals to their countries while remembering a cross-regional route.",
    topic: "capitals",
    difficulty: "introductory",
    durationMinutes: 12,
    stamp: {
      id: "capital-relay",
      title: "Capital Connector",
      mark: "capital",
      description: "Six linked nodes surrounding a central capital marker.",
    },
  },
  sources,
  stops([
    {
      id: "ottawa",
      countryId: "CAN",
      title: "Ottawa, Canada",
      latitude: 45.42,
      longitude: -75.7,
      routeDescription: "Start in eastern Canada at Ottawa.",
      story:
        "You are carrying an atlas relay between capitals. Begin at Ottawa and remember the country rather than assuming its best-known city must be the capital. Each handoff will connect a name to a place before the final route-order challenge.",
      task: choice(
        "Which city is Canada's capital?",
        [
          ["toronto", "Toronto"],
          ["vancouver", "Vancouver"],
          ["ottawa", "Ottawa"],
        ],
        "ottawa",
        "Ottawa is Canada's capital.",
        ["ottawa"],
        "A capital is the seat of national government; it need not be the country’s best-known city.",
      ),
    },
    {
      id: "brasilia",
      countryId: "BRA",
      title: "Brasília, Brazil",
      latitude: -15.79,
      longitude: -47.88,
      routeDescription:
        "Travel southeast from Ottawa to Brasília in central Brazil.",
      story:
        "Carry the relay into South America. Brasília is Brazil's capital. Keep the pair together in your atlas: city and country are different kinds of place, and selecting the country should not mean selecting only the city marker.",
      task: locate(
        "Select the country whose capital is Brasília.",
        "BRA",
        "Brasília is the capital of Brazil.",
        ["brasilia"],
        "Look in eastern South America.",
      ),
    },
    {
      id: "paris",
      countryId: "FRA",
      title: "Paris, France",
      latitude: 48.86,
      longitude: 2.35,
      routeDescription:
        "Cross northeast over the Atlantic to Paris in metropolitan France.",
      story:
        "The next handoff crosses the Atlantic to Paris. This route uses metropolitan France for orientation. Link its capital to the country, then remember that our next destination is not another European capital.",
      task: choice(
        "Which country has Paris as its capital?",
        [
          ["switzerland", "Switzerland"],
          ["france", "France"],
          ["belgium", "Belgium"],
        ],
        "france",
        "Paris is France's capital; the marker is in metropolitan France.",
        ["paris"],
        "Look west of Switzerland, toward the Atlantic coast.",
      ),
    },
    {
      id: "nairobi",
      countryId: "KEN",
      title: "Nairobi, Kenya",
      latitude: -1.29,
      longitude: 36.82,
      routeDescription: "Travel southeast from Paris to Nairobi in Kenya.",
      story:
        "The atlas now reaches Nairobi. Kenya's capital is the African handoff in this journey. Use the country outline or the searchable list to fix the pair in memory; no precise city clicking is required.",
      task: locate(
        "Select the country whose capital is Nairobi.",
        "KEN",
        "Nairobi is Kenya's capital.",
        ["nairobi"],
        "Look in East Africa.",
      ),
    },
    {
      id: "tokyo",
      countryId: "JPN",
      title: "Tokyo, Japan",
      latitude: 35.68,
      longitude: 139.75,
      routeDescription: "Travel northeast from Nairobi to Tokyo in Japan.",
      story:
        "From Africa, the relay reaches Tokyo in Japan. This capital-country pair anchors the East Asian segment. One more handoff remains; keep the sequence of places, not just the individual answers, in mind.",
      task: choice(
        "Which city is Japan's capital?",
        [
          ["tokyo", "Tokyo"],
          ["kyoto", "Kyoto"],
          ["osaka", "Osaka"],
        ],
        "tokyo",
        "Tokyo is Japan's capital. The imperial seat moved from Kyoto to the city then called Edo, which was renamed Tokyo.",
        ["tokyo"],
        "Kyoto was the earlier imperial capital. This question asks for the capital today.",
      ),
    },
    {
      id: "canberra",
      countryId: "AUS",
      title: "Canberra, Australia",
      latitude: -35.28,
      longitude: 149.13,
      routeDescription:
        "Travel south from Tokyo to Canberra in southeastern Australia.",
      story:
        "Finish at Canberra, Australia's national capital. The relay has crossed regions rather than simply collecting famous cities. Reconstruct the last three handoffs using the journey you just followed: Nairobi, Tokyo, then Canberra.",
      task: order(
        "You are arriving at Canberra. Recall the previous two stops and arrange these capitals in journey order, with the earliest at the top.",
        [
          ["canberra", "AUS", "Canberra, Australia"],
          ["nairobi", "KEN", "Nairobi, Kenya"],
          ["tokyo", "JPN", "Tokyo, Japan"],
        ],
        ["nairobi", "tokyo", "canberra"],
        "The authored route visits Nairobi, then Tokyo, then Canberra. This is route order, not a claim about distance or time zones.",
        ["nairobi", "tokyo", "canberra"],
        "The African handoff came before the East Asian handoff.",
      ),
    },
  ]),
);

import { freezeDaily } from "./contracts";

/** Versioned exercise reference points copied from sourced Capital Relay v1.
 * Rounded coordinates orient the activity, not a live geographic measurement.
 * No dependency on mutable country facts, timezone, network or locale.
 */
export const DAILY_CAPITAL_SNAPSHOT = freezeDaily([
  {
    id: "ottawa",
    countryId: "CAN",
    country: "Canada",
    capital: "Ottawa",
    latitude: 45.42,
    longitude: -75.7,
    source: {
      id: "ottawa",
      title: "Why Ottawa?",
      publisher: "City of Ottawa",
      url: "https://ottawa.ca/en/business/economic-development-services/economic-development/why-ottawa",
      publishedOn: "undated",
      accessedOn: "2026-10-04",
    },
  },
  {
    id: "brasilia",
    countryId: "BRA",
    country: "Brazil",
    capital: "Brasília",
    latitude: -15.79,
    longitude: -47.88,
    source: {
      id: "brasilia",
      title: "Brasília – DF",
      publisher: "Government of Brazil",
      url: "https://www.gov.br/g20/pt-br/sobre-o-g20/cidades-sede/brasilia-df",
      publishedOn: "undated",
      accessedOn: "2026-10-04",
    },
  },
  {
    id: "paris",
    countryId: "FRA",
    country: "France",
    capital: "Paris",
    latitude: 48.86,
    longitude: 2.35,
    source: {
      id: "paris",
      title: "Paris, Banks of the Seine",
      publisher: "UNESCO World Heritage Centre",
      url: "https://whc.unesco.org/en/list/600/",
      publishedOn: "undated",
      accessedOn: "2026-10-04",
    },
  },
  {
    id: "nairobi",
    countryId: "KEN",
    country: "Kenya",
    capital: "Nairobi",
    latitude: -1.29,
    longitude: 36.82,
    source: {
      id: "nairobi",
      title: "Kenya",
      publisher: "Kenya Ministry of Foreign Affairs",
      url: "https://www.mfa.go.ke/kenya",
      publishedOn: "undated",
      accessedOn: "2026-10-04",
    },
  },
  {
    id: "tokyo",
    countryId: "JPN",
    country: "Japan",
    capital: "Tokyo",
    latitude: 35.68,
    longitude: 139.75,
    source: {
      id: "tokyo",
      title: "Tokyo's History, Geography, and Population",
      publisher: "Tokyo Metropolitan Government",
      url: "https://www.english.metro.tokyo.lg.jp/w/000-101-007591",
      publishedOn: "undated",
      accessedOn: "2026-10-04",
    },
  },
  {
    id: "canberra",
    countryId: "AUS",
    country: "Australia",
    capital: "Canberra",
    latitude: -35.28,
    longitude: 149.13,
    source: {
      id: "canberra",
      title: "Canberra's history",
      publisher: "Australia National Capital Authority",
      url: "https://www.nca.gov.au/education/canberras-history",
      publishedOn: "undated",
      accessedOn: "2026-10-04",
    },
  },
] as const);

/** World Bank capital names and reference points, rounded and frozen here.
 * [id, countryId, country, capital, latitude, longitude]
 */
const WORLD_BANK_CAPITALS = [
  ["buenos-aires", "ARG", "Argentina", "Buenos Aires", -34.61, -58.42],
  ["santiago", "CHL", "Chile", "Santiago", -33.48, -70.65],
  ["bogota", "COL", "Colombia", "Bogotá", 4.61, -74.08],
  ["mexico-city", "MEX", "Mexico", "Mexico City", 19.43, -99.13],
  ["lima", "PER", "Peru", "Lima", -12.09, -77.05],
  ["montevideo", "URY", "Uruguay", "Montevideo", -34.89, -56.07],
  ["havana", "CUB", "Cuba", "Havana", 23.13, -82.37],
  ["washington-dc", "USA", "United States", "Washington, D.C.", 38.89, -77.03],
  ["quito", "ECU", "Ecuador", "Quito", -0.23, -78.52],
  ["panama-city", "PAN", "Panama", "Panama City", 8.99, -79.52],
  ["vienna", "AUT", "Austria", "Vienna", 48.22, 16.38],
  ["berlin", "DEU", "Germany", "Berlin", 52.52, 13.41],
  ["athens", "GRC", "Greece", "Athens", 37.98, 23.72],
  ["budapest", "HUN", "Hungary", "Budapest", 47.5, 19.04],
  ["dublin", "IRL", "Ireland", "Dublin", 53.34, -6.27],
  ["rome", "ITA", "Italy", "Rome", 41.9, 12.48],
  ["oslo", "NOR", "Norway", "Oslo", 59.91, 10.74],
  ["warsaw", "POL", "Poland", "Warsaw", 52.26, 21.02],
  ["lisbon", "PRT", "Portugal", "Lisbon", 38.71, -9.14],
  ["madrid", "ESP", "Spain", "Madrid", 40.42, -3.7],
  ["stockholm", "SWE", "Sweden", "Stockholm", 59.33, 18.06],
  ["london", "GBR", "United Kingdom", "London", 51.5, -0.13],
  ["reykjavik", "ISL", "Iceland", "Reykjavik", 64.14, -21.9],
  ["helsinki", "FIN", "Finland", "Helsinki", 60.16, 24.95],
  ["cairo", "EGY", "Egypt", "Cairo", 30.1, 31.25],
  ["addis-ababa", "ETH", "Ethiopia", "Addis Ababa", 9.02, 38.75],
  ["accra", "GHA", "Ghana", "Accra", 5.57, -0.21],
  ["rabat", "MAR", "Morocco", "Rabat", 33.99, -6.87],
  ["windhoek", "NAM", "Namibia", "Windhoek", -22.56, 17.09],
  ["abuja", "NGA", "Nigeria", "Abuja", 9.06, 7.49],
  ["dakar", "SEN", "Senegal", "Dakar", 14.72, -17.47],
  ["tunis", "TUN", "Tunisia", "Tunis", 36.79, 10.21],
  ["lusaka", "ZMB", "Zambia", "Lusaka", -15.4, 28.29],
  ["kampala", "UGA", "Uganda", "Kampala", 0.31, 32.57],
  ["new-delhi", "IND", "India", "New Delhi", 28.64, 77.22],
  ["bangkok", "THA", "Thailand", "Bangkok", 13.73, 100.52],
  ["hanoi", "VNM", "Vietnam", "Hanoi", 21.01, 105.83],
  ["manila", "PHL", "Philippines", "Manila", 14.55, 121.03],
  ["seoul", "KOR", "South Korea", "Seoul", 37.53, 126.96],
  ["kathmandu", "NPL", "Nepal", "Kathmandu", 27.69, 85.32],
  ["amman", "JOR", "Jordan", "Amman", 31.95, 35.93],
  ["astana", "KAZ", "Kazakhstan", "Astana", 51.19, 71.44],
  ["muscat", "OMN", "Oman", "Muscat", 23.61, 58.59],
  ["wellington", "NZL", "New Zealand", "Wellington", -41.29, 174.78],
  ["suva", "FJI", "Fiji", "Suva", -18.11, 178.4],
  ["port-moresby", "PNG", "Papua New Guinea", "Port Moresby", -9.47, 147.19],
] as const;

/** Every place from DAILY_POOL_START onward. Changing this list, or its order,
 * changes past puzzles: add a new start date instead.
 */
export const DAILY_CAPITAL_POOL = freezeDaily([
  ...DAILY_CAPITAL_SNAPSHOT,
  ...WORLD_BANK_CAPITALS.map(
    ([id, countryId, country, capital, latitude, longitude]) => ({
      id,
      countryId,
      country,
      capital,
      latitude,
      longitude,
      source: {
        id,
        title: `Country information: ${country}`,
        publisher: "World Bank",
        url: `https://api.worldbank.org/v2/country/${countryId}?format=json`,
        publishedOn: "undated" as const,
        accessedOn: "2026-12-04",
      },
    }),
  ),
]);
/** Earlier dates keep the original six places, so saved and shared days match. */
export const DAILY_POOL_START = "2026-12-14";

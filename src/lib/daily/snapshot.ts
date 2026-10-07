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

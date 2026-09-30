/**
 * Identity metadata extracted from packaged Natural Earth countries-50m.geojson.
 * Supplemented with common/legacy aliases and alpha-2 codes for small territories.
 * Facts remain in src/data/country-data.ts; this is the single alias registry.
 * XK/XKX is an application convention for Kosovo, not an assigned ISO code.
 */
export const COUNTRY_IDENTITIES = [
  {
    id: "USA",
    alpha2: "US",
    aliases: ["United States of America", "U.S.", "U.S.A."],
  },
  {
    id: "CHN",
    alpha2: "CN",
    aliases: ["People's Republic of China"],
  },
  {
    id: "FRA",
    alpha2: "FR",
    aliases: ["French Republic"],
  },
  {
    id: "LKA",
    alpha2: "LK",
    aliases: ["Democratic Socialist Republic of Sri Lanka"],
  },
  {
    id: "COL",
    alpha2: "CO",
    aliases: ["Republic of Colombia"],
  },
  {
    id: "BFA",
    alpha2: "BF",
    aliases: [],
  },
  {
    id: "NLD",
    alpha2: "NL",
    aliases: ["Kingdom of the Netherlands"],
  },
  {
    id: "PSE",
    alpha2: "PS",
    aliases: ["West Bank and Gaza", "State of Palestine"],
  },
  {
    id: "TGO",
    alpha2: "TG",
    aliases: ["Togolese Republic"],
  },
  {
    id: "ROU",
    alpha2: "RO",
    aliases: [],
  },
  {
    id: "KOR",
    alpha2: "KR",
    aliases: ["Republic of Korea", "Korea, Republic of", "Korea, Rep."],
  },
  {
    id: "KEN",
    alpha2: "KE",
    aliases: ["Republic of Kenya"],
  },
  {
    id: "IRN",
    alpha2: "IR",
    aliases: ["Islamic Republic of Iran", "Iran, Islamic Republic of"],
  },
  {
    id: "BLR",
    alpha2: "BY",
    aliases: ["Republic of Belarus"],
  },
  {
    id: "EST",
    alpha2: "EE",
    aliases: ["Republic of Estonia"],
  },
  {
    id: "SSD",
    alpha2: "SS",
    aliases: ["S. Sudan", "Republic of South Sudan"],
  },
  {
    id: "CYP",
    alpha2: "CY",
    aliases: ["Republic of Cyprus"],
  },
  {
    id: "LBN",
    alpha2: "LB",
    aliases: ["Lebanese Republic"],
  },
  {
    id: "LVA",
    alpha2: "LV",
    aliases: ["Republic of Latvia"],
  },
  {
    id: "PRT",
    alpha2: "PT",
    aliases: ["Portuguese Republic"],
  },
  {
    id: "SEN",
    alpha2: "SN",
    aliases: ["Republic of Senegal"],
  },
  {
    id: "SVK",
    alpha2: "SK",
    aliases: ["Slovak Republic"],
  },
  {
    id: "CAF",
    alpha2: "CF",
    aliases: ["Central African Rep."],
  },
  {
    id: "ITA",
    alpha2: "IT",
    aliases: ["Italian Republic"],
  },
  {
    id: "POL",
    alpha2: "PL",
    aliases: ["Republic of Poland"],
  },
  {
    id: "NER",
    alpha2: "NE",
    aliases: ["Republic of Niger"],
  },
  {
    id: "DEU",
    alpha2: "DE",
    aliases: ["Federal Republic of Germany"],
  },
  {
    id: "MEX",
    alpha2: "MX",
    aliases: ["United Mexican States"],
  },
  {
    id: "EGY",
    alpha2: "EG",
    aliases: ["Arab Republic of Egypt"],
  },
  {
    id: "NGA",
    alpha2: "NG",
    aliases: ["Federal Republic of Nigeria"],
  },
  {
    id: "LUX",
    alpha2: "LU",
    aliases: ["Grand Duchy of Luxembourg"],
  },
  {
    id: "ESP",
    alpha2: "ES",
    aliases: ["Kingdom of Spain"],
  },
  {
    id: "ISR",
    alpha2: "IL",
    aliases: ["State of Israel"],
  },
  {
    id: "SGP",
    alpha2: "SG",
    aliases: ["Republic of Singapore"],
  },
  {
    id: "SWE",
    alpha2: "SE",
    aliases: ["Kingdom of Sweden"],
  },
  {
    id: "ISL",
    alpha2: "IS",
    aliases: ["Republic of Iceland"],
  },
  {
    id: "VEN",
    alpha2: "VE",
    aliases: [
      "Bolivarian Republic of Venezuela",
      "Venezuela, Bolivarian Republic of",
    ],
  },
  {
    id: "GBR",
    alpha2: "GB",
    aliases: [
      "United Kingdom of Great Britain and Northern Ireland",
      "UK",
      "U.K.",
      "Britain",
      "Great Britain",
    ],
  },
  {
    id: "JPN",
    alpha2: "JP",
    aliases: [],
  },
  {
    id: "MKD",
    alpha2: "MK",
    aliases: ["Republic of North Macedonia", "Macedonia"],
  },
  {
    id: "URY",
    alpha2: "UY",
    aliases: ["Oriental Republic of Uruguay"],
  },
  {
    id: "AUT",
    alpha2: "AT",
    aliases: ["Republic of Austria"],
  },
  {
    id: "CZE",
    alpha2: "CZ",
    aliases: ["Czech Republic"],
  },
  {
    id: "CAN",
    alpha2: "CA",
    aliases: [],
  },
  {
    id: "PAN",
    alpha2: "PA",
    aliases: ["Republic of Panama"],
  },
  {
    id: "IRL",
    alpha2: "IE",
    aliases: [],
  },
  {
    id: "BGD",
    alpha2: "BD",
    aliases: ["People's Republic of Bangladesh"],
  },
  {
    id: "ZAF",
    alpha2: "ZA",
    aliases: ["Republic of South Africa"],
  },
  {
    id: "IND",
    alpha2: "IN",
    aliases: ["Republic of India"],
  },
  {
    id: "LTU",
    alpha2: "LT",
    aliases: ["Republic of Lithuania"],
  },
  {
    id: "SVN",
    alpha2: "SI",
    aliases: ["Republic of Slovenia"],
  },
  {
    id: "TCD",
    alpha2: "TD",
    aliases: ["Republic of Chad"],
  },
  {
    id: "MYS",
    alpha2: "MY",
    aliases: [],
  },
  {
    id: "DNK",
    alpha2: "DK",
    aliases: ["Kingdom of Denmark"],
  },
  {
    id: "PHL",
    alpha2: "PH",
    aliases: ["Republic of the Philippines"],
  },
  {
    id: "PER",
    alpha2: "PE",
    aliases: ["Republic of Peru"],
  },
  {
    id: "CMR",
    alpha2: "CM",
    aliases: ["Republic of Cameroon"],
  },
  {
    id: "RUS",
    alpha2: "RU",
    aliases: ["Russian Federation"],
  },
  {
    id: "TUR",
    alpha2: "TR",
    aliases: ["Republic of Turkey", "Türkiye", "Turkiye"],
  },
  {
    id: "GHA",
    alpha2: "GH",
    aliases: ["Republic of Ghana"],
  },
  {
    id: "BHR",
    alpha2: "BH",
    aliases: ["Kingdom of Bahrain"],
  },
  {
    id: "PAK",
    alpha2: "PK",
    aliases: ["Islamic Republic of Pakistan"],
  },
  {
    id: "ARG",
    alpha2: "AR",
    aliases: ["Argentine Republic"],
  },
  {
    id: "VNM",
    alpha2: "VN",
    aliases: ["Socialist Republic of Vietnam", "Viet Nam"],
  },
  {
    id: "THA",
    alpha2: "TH",
    aliases: ["Kingdom of Thailand"],
  },
  {
    id: "UGA",
    alpha2: "UG",
    aliases: ["Republic of Uganda"],
  },
  {
    id: "MLI",
    alpha2: "ML",
    aliases: ["Republic of Mali"],
  },
  {
    id: "BEL",
    alpha2: "BE",
    aliases: ["Kingdom of Belgium"],
  },
  {
    id: "ZMB",
    alpha2: "ZM",
    aliases: ["Republic of Zambia"],
  },
  {
    id: "AFG",
    alpha2: "AF",
    aliases: ["Islamic State of Afghanistan"],
  },
  {
    id: "CHE",
    alpha2: "CH",
    aliases: ["Swiss Confederation"],
  },
  {
    id: "RWA",
    alpha2: "RW",
    aliases: ["Republic of Rwanda"],
  },
  {
    id: "GRC",
    alpha2: "GR",
    aliases: ["Hellenic Republic"],
  },
  {
    id: "FIN",
    alpha2: "FI",
    aliases: ["Republic of Finland"],
  },
  {
    id: "IDN",
    alpha2: "ID",
    aliases: ["Republic of Indonesia"],
  },
  {
    id: "BRA",
    alpha2: "BR",
    aliases: ["Federative Republic of Brazil"],
  },
  {
    id: "AUS",
    alpha2: "AU",
    aliases: ["Commonwealth of Australia"],
  },
  {
    id: "ZWE",
    alpha2: "ZW",
    aliases: ["Republic of Zimbabwe"],
  },
  {
    id: "MDG",
    alpha2: "MG",
    aliases: ["Republic of Madagascar"],
  },
  {
    id: "AGO",
    alpha2: "AO",
    aliases: ["People's Republic of Angola"],
  },
  {
    id: "NOR",
    alpha2: "NO",
    aliases: ["Kingdom of Norway"],
  },
  {
    id: "YEM",
    alpha2: "YE",
    aliases: ["Republic of Yemen"],
  },
  {
    id: "MAR",
    alpha2: "MA",
    aliases: ["Kingdom of Morocco"],
  },
  {
    id: "TZA",
    alpha2: "TZ",
    aliases: ["United Republic of Tanzania", "Tanzania, United Republic of"],
  },
  {
    id: "HRV",
    alpha2: "HR",
    aliases: ["Republic of Croatia"],
  },
  {
    id: "BEN",
    alpha2: "BJ",
    aliases: ["Republic of Benin"],
  },
  {
    id: "GMB",
    alpha2: "GM",
    aliases: ["The Gambia", "Republic of the Gambia"],
  },
  {
    id: "UZB",
    alpha2: "UZ",
    aliases: ["Republic of Uzbekistan"],
  },
  {
    id: "ARM",
    alpha2: "AM",
    aliases: ["Republic of Armenia"],
  },
  {
    id: "UKR",
    alpha2: "UA",
    aliases: [],
  },
  {
    id: "DJI",
    alpha2: "DJ",
    aliases: ["Republic of Djibouti"],
  },
  {
    id: "TWN",
    alpha2: "TW",
    aliases: [],
  },
  {
    id: "GIN",
    alpha2: "GN",
    aliases: ["Republic of Guinea"],
  },
  {
    id: "HUN",
    alpha2: "HU",
    aliases: ["Republic of Hungary"],
  },
  {
    id: "DZA",
    alpha2: "DZ",
    aliases: ["People's Democratic Republic of Algeria"],
  },
  {
    id: "NAM",
    alpha2: "NA",
    aliases: ["Republic of Namibia"],
  },
  {
    id: "NIC",
    alpha2: "NI",
    aliases: ["Republic of Nicaragua"],
  },
  {
    id: "ECU",
    alpha2: "EC",
    aliases: ["Republic of Ecuador"],
  },
  {
    id: "MWI",
    alpha2: "MW",
    aliases: ["Republic of Malawi"],
  },
  {
    id: "LAO",
    alpha2: "LA",
    aliases: ["Lao PDR", "Lao People's Democratic Republic"],
  },
  {
    id: "ERI",
    alpha2: "ER",
    aliases: ["State of Eritrea"],
  },
  {
    id: "COD",
    alpha2: "CD",
    aliases: [
      "Congo",
      "Dem. Rep. Congo",
      "Democratic Republic of the Congo",
      "DRC",
      "D.R. Congo",
      "Congo-Kinshasa",
      "Congo, Democratic Republic of the",
      "Congo, Dem. Rep.",
    ],
  },
  {
    id: "LBY",
    alpha2: "LY",
    aliases: [],
  },
  {
    id: "NZL",
    alpha2: "NZ",
    aliases: [],
  },
  {
    id: "ARE",
    alpha2: "AE",
    aliases: ["UAE", "U.A.E."],
  },
  {
    id: "MDA",
    alpha2: "MD",
    aliases: ["Republic of Moldova", "Moldova, Republic of"],
  },
  {
    id: "MUS",
    alpha2: "MU",
    aliases: ["Republic of Mauritius"],
  },
  {
    id: "BTN",
    alpha2: "BT",
    aliases: ["Kingdom of Bhutan"],
  },
  {
    id: "KWT",
    alpha2: "KW",
    aliases: ["State of Kuwait"],
  },
  {
    id: "BIH",
    alpha2: "BA",
    aliases: ["Bosnia and Herz."],
  },
  {
    id: "SAU",
    alpha2: "SA",
    aliases: ["Kingdom of Saudi Arabia"],
  },
  {
    id: "HND",
    alpha2: "HN",
    aliases: ["Republic of Honduras"],
  },
  {
    id: "CIV",
    alpha2: "CI",
    aliases: ["Côte d'Ivoire", "Republic of Ivory Coast", "Cote dIvoire"],
  },
  {
    id: "KHM",
    alpha2: "KH",
    aliases: ["Kingdom of Cambodia"],
  },
  {
    id: "SYR",
    alpha2: "SY",
    aliases: ["Syrian Arab Republic"],
  },
  {
    id: "PRY",
    alpha2: "PY",
    aliases: ["Republic of Paraguay"],
  },
  {
    id: "SOM",
    alpha2: "SO",
    aliases: ["Federal Republic of Somalia"],
  },
  {
    id: "MOZ",
    alpha2: "MZ",
    aliases: ["Republic of Mozambique"],
  },
  {
    id: "NPL",
    alpha2: "NP",
    aliases: [],
  },
  {
    id: "ETH",
    alpha2: "ET",
    aliases: ["Federal Democratic Republic of Ethiopia"],
  },
  {
    id: "KAZ",
    alpha2: "KZ",
    aliases: ["Republic of Kazakhstan"],
  },
  {
    id: "ALB",
    alpha2: "AL",
    aliases: ["Republic of Albania"],
  },
  {
    id: "DOM",
    alpha2: "DO",
    aliases: ["Dominican Rep."],
  },
  {
    id: "SLE",
    alpha2: "SL",
    aliases: ["Republic of Sierra Leone"],
  },
  {
    id: "HKG",
    alpha2: "HK",
    aliases: [
      "Hong Kong S.A.R.",
      "Hong Kong Special Administrative Region, PRC",
    ],
  },
  {
    id: "SLV",
    alpha2: "SV",
    aliases: ["Republic of El Salvador"],
  },
  {
    id: "CHL",
    alpha2: "CL",
    aliases: ["Republic of Chile"],
  },
  {
    id: "STP",
    alpha2: "ST",
    aliases: [
      "São Tomé and Principe",
      "Democratic Republic of São Tomé and Principe",
    ],
  },
  {
    id: "CUB",
    alpha2: "CU",
    aliases: ["Republic of Cuba"],
  },
  {
    id: "LBR",
    alpha2: "LR",
    aliases: ["Republic of Liberia"],
  },
  {
    id: "MNG",
    alpha2: "MN",
    aliases: [],
  },
  {
    id: "BDI",
    alpha2: "BI",
    aliases: ["Republic of Burundi"],
  },
  {
    id: "BRB",
    alpha2: "BB",
    aliases: [],
  },
  {
    id: "BOL",
    alpha2: "BO",
    aliases: [
      "Plurinational State of Bolivia",
      "Bolivia, Plurinational State of",
    ],
  },
  {
    id: "JAM",
    alpha2: "JM",
    aliases: [],
  },
  {
    id: "COG",
    alpha2: "CG",
    aliases: [
      "Congo",
      "Congo-Brazzaville",
      "Congo, Republic of the",
      "Congo, Rep.",
    ],
  },
  {
    id: "CRI",
    alpha2: "CR",
    aliases: ["Republic of Costa Rica"],
  },
  {
    id: "GAB",
    alpha2: "GA",
    aliases: ["Gabonese Republic"],
  },
  {
    id: "IRQ",
    alpha2: "IQ",
    aliases: ["Republic of Iraq"],
  },
  {
    id: "JOR",
    alpha2: "JO",
    aliases: ["Hashemite Kingdom of Jordan"],
  },
  {
    id: "MNE",
    alpha2: "ME",
    aliases: [],
  },
  {
    id: "BWA",
    alpha2: "BW",
    aliases: ["Republic of Botswana"],
  },
  {
    id: "BGR",
    alpha2: "BG",
    aliases: ["Republic of Bulgaria"],
  },
  {
    id: "GNQ",
    alpha2: "GQ",
    aliases: ["Eq. Guinea", "Republic of Equatorial Guinea"],
  },
  {
    id: "TUN",
    alpha2: "TN",
    aliases: ["Republic of Tunisia"],
  },
  {
    id: "GTM",
    alpha2: "GT",
    aliases: ["Republic of Guatemala"],
  },
  {
    id: "VUT",
    alpha2: "VU",
    aliases: ["Republic of Vanuatu"],
  },
  {
    id: "MHL",
    alpha2: "MH",
    aliases: ["Marshall Is.", "Republic of the Marshall Islands"],
  },
  {
    id: "KIR",
    alpha2: "KI",
    aliases: ["Republic of Kiribati"],
  },
  {
    id: "KGZ",
    alpha2: "KG",
    aliases: ["Kyrgyz Republic"],
  },
  {
    id: "SUR",
    alpha2: "SR",
    aliases: ["Republic of Suriname"],
  },
  {
    id: "PLW",
    alpha2: "PW",
    aliases: ["Republic of Palau"],
  },
  {
    id: "MCO",
    alpha2: "MC",
    aliases: ["Principality of Monaco"],
  },
  {
    id: "FRO",
    alpha2: "FO",
    aliases: ["Faeroe Is.", "Faeroe Islands", "Føroyar Is. (Faeroe Is.)"],
  },
  {
    id: "SXM",
    alpha2: "SX",
    aliases: ["Sint Maarten (Dutch part)"],
  },
  {
    id: "LCA",
    alpha2: "LC",
    aliases: [],
  },
  {
    id: "MLT",
    alpha2: "MT",
    aliases: ["Republic of Malta"],
  },
  {
    id: "HTI",
    alpha2: "HT",
    aliases: ["Republic of Haiti"],
  },
  {
    id: "LIE",
    alpha2: "LI",
    aliases: ["Principality of Liechtenstein"],
  },
  {
    id: "QAT",
    alpha2: "QA",
    aliases: ["State of Qatar"],
  },
  {
    id: "PNG",
    alpha2: "PG",
    aliases: ["Independent State of Papua New Guinea"],
  },
  {
    id: "BLZ",
    alpha2: "BZ",
    aliases: [],
  },
  {
    id: "TTO",
    alpha2: "TT",
    aliases: ["Republic of Trinidad and Tobago"],
  },
  {
    id: "DMA",
    alpha2: "DM",
    aliases: ["Commonwealth of Dominica"],
  },
  {
    id: "MAF",
    alpha2: "MF",
    aliases: ["St-Martin", "Saint-Martin", "Saint-Martin (French part)"],
  },
  {
    id: "CUW",
    alpha2: "CW",
    aliases: [],
  },
  {
    id: "MRT",
    alpha2: "MR",
    aliases: ["Islamic Republic of Mauritania"],
  },
  {
    id: "GIB",
    alpha2: "GI",
    aliases: [],
  },
  {
    id: "TON",
    alpha2: "TO",
    aliases: ["Kingdom of Tonga"],
  },
  {
    id: "FJI",
    alpha2: "FJ",
    aliases: ["Republic of Fiji"],
  },
  {
    id: "SLB",
    alpha2: "SB",
    aliases: ["Solomon Is."],
  },
  {
    id: "MMR",
    alpha2: "MM",
    aliases: ["Republic of the Union of Myanmar", "Burma"],
  },
  {
    id: "NIU",
    alpha2: "NU",
    aliases: [],
  },
  {
    id: "TJK",
    alpha2: "TJ",
    aliases: ["Republic of Tajikistan"],
  },
  {
    id: "WSM",
    alpha2: "WS",
    aliases: ["Independent State of Samoa"],
  },
  {
    id: "TUV",
    alpha2: "TV",
    aliases: [],
  },
  {
    id: "NRU",
    alpha2: "NR",
    aliases: ["Republic of Nauru"],
  },
  {
    id: "COK",
    alpha2: "CK",
    aliases: ["Cook Is."],
  },
  {
    id: "FSM",
    alpha2: "FM",
    aliases: [
      "Federated States of Micronesia",
      "Micronesia, Federated States of",
    ],
  },
  {
    id: "GUY",
    alpha2: "GY",
    aliases: ["Co-operative Republic of Guyana"],
  },
  {
    id: "BRN",
    alpha2: "BN",
    aliases: ["Brunei Darussalam", "Negara Brunei Darussalam"],
  },
  {
    id: "OMN",
    alpha2: "OM",
    aliases: ["Sultanate of Oman"],
  },
  {
    id: "COM",
    alpha2: "KM",
    aliases: ["Union of the Comoros"],
  },
  {
    id: "MYT",
    alpha2: "YT",
    aliases: [],
  },
  {
    id: "XKX",
    alpha2: "XK",
    aliases: ["Republic of Kosovo", "UNK"],
  },
  {
    id: "REU",
    alpha2: "RE",
    aliases: [],
  },
  {
    id: "AIA",
    alpha2: "AI",
    aliases: [],
  },
  {
    id: "VAT",
    alpha2: "VA",
    aliases: ["Vatican", "State of the Vatican City", "Holy See"],
  },
  {
    id: "GUF",
    alpha2: "GF",
    aliases: [],
  },
  {
    id: "JEY",
    alpha2: "JE",
    aliases: ["Bailiwick of Jersey"],
  },
  {
    id: "MDV",
    alpha2: "MV",
    aliases: ["Republic of Maldives"],
  },
  {
    id: "GNB",
    alpha2: "GW",
    aliases: ["Republic of Guinea-Bissau"],
  },
  {
    id: "GUM",
    alpha2: "GU",
    aliases: ["Territory of Guam"],
  },
  {
    id: "TKM",
    alpha2: "TM",
    aliases: [],
  },
  {
    id: "ATG",
    alpha2: "AG",
    aliases: ["Antigua and Barb."],
  },
  {
    id: "PYF",
    alpha2: "PF",
    aliases: ["Fr. Polynesia"],
  },
  {
    id: "PCN",
    alpha2: "PN",
    aliases: ["Pitcairn Is.", "Pitcairn, Henderson, Ducie and Oeno Islands"],
  },
  {
    id: "GEO",
    alpha2: "GE",
    aliases: [],
  },
  {
    id: "WLF",
    alpha2: "WF",
    aliases: ["Wallis and Futuna Is.", "Wallis and Futuna Islands"],
  },
  {
    id: "ASM",
    alpha2: "AS",
    aliases: [],
  },
  {
    id: "BLM",
    alpha2: "BL",
    aliases: ["St-Barthélemy", "Saint-Barthélemy", "Saint Barthelemy"],
  },
  {
    id: "PRI",
    alpha2: "PR",
    aliases: ["Commonwealth of Puerto Rico"],
  },
  {
    id: "LSO",
    alpha2: "LS",
    aliases: ["Kingdom of Lesotho"],
  },
  {
    id: "AZE",
    alpha2: "AZ",
    aliases: ["Republic of Azerbaijan"],
  },
  {
    id: "NFK",
    alpha2: "NF",
    aliases: ["Territory of Norfolk Island"],
  },
  {
    id: "NCL",
    alpha2: "NC",
    aliases: [],
  },
  {
    id: "TKL",
    alpha2: "TK",
    aliases: [],
  },
  {
    id: "BHS",
    alpha2: "BS",
    aliases: ["The Bahamas", "Commonwealth of the Bahamas"],
  },
  {
    id: "CPV",
    alpha2: "CV",
    aliases: ["Cabo Verde", "Republic of Cabo Verde"],
  },
  {
    id: "SMR",
    alpha2: "SM",
    aliases: ["Republic of San Marino"],
  },
  {
    id: "VGB",
    alpha2: "VG",
    aliases: ["British Virgin Is."],
  },
  {
    id: "VIR",
    alpha2: "VI",
    aliases: ["U.S. Virgin Is.", "Virgin Islands of the United States"],
  },
  {
    id: "KNA",
    alpha2: "KN",
    aliases: ["St. Kitts and Nevis", "Federation of Saint Kitts and Nevis"],
  },
  {
    id: "BES",
    alpha2: "BQ",
    aliases: [],
  },
  {
    id: "CCK",
    alpha2: "CC",
    aliases: [],
  },
  {
    id: "TCA",
    alpha2: "TC",
    aliases: ["Turks and Caicos Is."],
  },
  {
    id: "GRD",
    alpha2: "GD",
    aliases: [],
  },
  {
    id: "SYC",
    alpha2: "SC",
    aliases: ["Republic of Seychelles"],
  },
  {
    id: "GGY",
    alpha2: "GG",
    aliases: ["Bailiwick of Guernsey"],
  },
  {
    id: "IMN",
    alpha2: "IM",
    aliases: [],
  },
  {
    id: "ALA",
    alpha2: "AX",
    aliases: ["Åland", "Aland"],
  },
  {
    id: "TLS",
    alpha2: "TL",
    aliases: ["East Timor", "Democratic Republic of Timor-Leste"],
  },
  {
    id: "PRK",
    alpha2: "KP",
    aliases: [
      "Dem. Rep. Korea",
      "Democratic People's Republic of Korea",
      "Korea, Democratic People's Republic of",
    ],
  },
  {
    id: "AND",
    alpha2: "AD",
    aliases: ["Principality of Andorra"],
  },
  {
    id: "SHN",
    alpha2: "SH",
    aliases: ["Saint Helena"],
  },
  {
    id: "GLP",
    alpha2: "GP",
    aliases: [],
  },
  {
    id: "FLK",
    alpha2: "FK",
    aliases: ["Falkland Is.", "Falkland Islands / Malvinas"],
  },
  {
    id: "MTQ",
    alpha2: "MQ",
    aliases: [],
  },
  {
    id: "SRB",
    alpha2: "RS",
    aliases: ["Republic of Serbia"],
  },
  {
    id: "MNP",
    alpha2: "MP",
    aliases: ["N. Mariana Is.", "Commonwealth of the Northern Mariana Islands"],
  },
  {
    id: "VCT",
    alpha2: "VC",
    aliases: ["St. Vin. and Gren."],
  },
  {
    id: "MSR",
    alpha2: "MS",
    aliases: [],
  },
  {
    id: "CXR",
    alpha2: "CX",
    aliases: [],
  },
  {
    id: "SJM",
    alpha2: "SJ",
    aliases: [],
  },
  {
    id: "CYM",
    alpha2: "KY",
    aliases: ["Cayman Is."],
  },
  {
    id: "SDN",
    alpha2: "SD",
    aliases: ["Republic of the Sudan"],
  },
  {
    id: "ABW",
    alpha2: "AW",
    aliases: [],
  },
  {
    id: "ESH",
    alpha2: "EH",
    aliases: ["W. Sahara", "Sahrawi Arab Democratic Republic"],
  },
  {
    id: "SWZ",
    alpha2: "SZ",
    aliases: ["eSwatini", "Kingdom of eSwatini", "Swaziland"],
  },
] as const;

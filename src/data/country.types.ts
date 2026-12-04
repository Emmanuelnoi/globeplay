/** Framework-neutral country data contracts shared by the globe and game modes. */
export type IndicatorKey =
  | "population"
  | "area"
  | "gdpPerCapita"
  | "lifeExpectancy"
  | "hdi"
  | "happiness";
export interface IndicatorEvidence {
  readonly referenceYear: number | null;
  readonly sourceTitle: string | null;
  readonly sourceUrl: string | null;
  readonly quality: "verified" | "estimated" | "unknown";
  /** When the value was copied from its source, as an ISO date. */
  readonly retrievedOn?: string;
}
export interface CountryDataRecord {
  readonly indicatorEvidence?: Readonly<
    Partial<Record<IndicatorKey, IndicatorEvidence>>
  >;
  readonly id: string;
  readonly name: string;
  readonly code: string;
  readonly capital: string;
  readonly population: number;
  readonly region: string;
  readonly subregion: string;
  readonly latitude: number;
  readonly longitude: number;
  readonly area: number;
  readonly timezones: string[];
  readonly gdpPerCapita: number | null;
  readonly lifeExpectancy: number | null;
  readonly hdi: number | null;
  readonly happiness: number | null;
  readonly gdpPerCapitaFormatted: string;
  readonly lifeExpectancyFormatted: string;
  readonly hdiFormatted: string;
  readonly hdiCategory: HDICategory | null;
  readonly happinessFormatted: string;
  readonly populationFormatted: string;
  readonly dataSource: string;
  readonly dataCompleteness: number;
}

export interface CountryDataMeta {
  readonly generatedAt: string;
  readonly totalCountries: number;
  readonly dataCompleteness: {
    readonly average: number;
    readonly withGDP: number;
    readonly withLifeExpectancy: number;
    readonly withHDI: number;
    readonly withHappiness: number;
  };
  readonly sources: string[];
  readonly dataQuality: {
    readonly manualData: number;
    readonly apiData: number;
    readonly estimatedData: number;
  };
}

export type CountryRegion =
  "Africa" | "Americas" | "Asia" | "Europe" | "Oceania";

export type HDICategory = "Very High" | "High" | "Medium" | "Low";

export interface CountryFilter {
  readonly regions?: CountryRegion[];
  readonly hdiCategories?: HDICategory[];
  readonly minPopulation?: number;
  readonly maxPopulation?: number;
  readonly minGDP?: number;
  readonly maxGDP?: number;
  readonly minDataCompleteness?: number;
  readonly dataSources?: string[];
}

export interface CountrySearchOptions {
  readonly query?: string;
  readonly fields?: Array<keyof CountryDataRecord>;
  readonly caseSensitive?: boolean;
  readonly includeEstimated?: boolean;
}

export type DiscoverySource = "globe" | "search" | "facts";
export interface DiscoveryIntent {
  countryId: string;
  firstDiscoveredAt: string;
  source: DiscoverySource;
}

export type DiscoverySource = "globe" | "search" | "facts";
export interface DiscoveryIntent {
  countryId: string;
  firstDiscoveredAt: string;
  source: DiscoverySource;
  /** Captured at the real interaction, never retroactively during hydration. */
  accountOwnerId?: string;
}

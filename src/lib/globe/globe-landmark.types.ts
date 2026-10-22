export const LANDMARK_KINDS = [
  "petra",
  "taj",
  "wall",
  "reef",
  "serengeti",
  "iguazu",
  "machu",
] as const;

export type LandmarkKind = (typeof LANDMARK_KINDS)[number];

export interface GlobeLandmarkRecord {
  id: string;
  latitude: number;
  longitude: number;
  kind: LandmarkKind;
}

export interface GlobeLandmarkCommand {
  scope: string;
  landmarks: readonly GlobeLandmarkRecord[];
  /** Only a newly evaluated stop has a timestamp; hydration is static. */
  reveal?: { id: string; at: number };
}

export interface DiscoverySceneCommand extends GlobeLandmarkCommand {
  selectedId: string | null;
  focusVersion: number;
}

export interface LandmarkSceneCommand {
  run: GlobeLandmarkCommand | null;
  discovery: DiscoverySceneCommand | null;
}

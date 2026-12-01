/** Authored illustrative anchors, not a land-cover or weather dataset.
 * Regional source/modeling notes: docs/environmental-detail/SOURCES.md. */
export const SCENERY_TERRAIN = [
  { kind: "mountain", latitude: -15, longitude: -70, region: "Andes" },
  { kind: "forest", latitude: -3, longitude: -62, region: "Amazon interior" },
  { kind: "mountain", latitude: 29, longitude: 86, region: "Himalayas" },
  {
    kind: "forest",
    latitude: 0,
    longitude: 22,
    region: "Congo Basin interior",
  },
  { kind: "mountain", latitude: 40, longitude: -106, region: "Rockies" },
  {
    kind: "forest",
    latitude: 63,
    longitude: 15,
    region: "Scandinavian interior",
  },
  { kind: "mountain", latitude: 46.4, longitude: 9.8, region: "Alps" },
  { kind: "forest", latitude: 60, longitude: 100, region: "Siberian interior" },
] as const;
/** Clouds are decorative, fixed, and do not encode prevailing weather. */
export const SCENERY_CLOUDS = [
  [-28, -120],
  [35, -35],
  [-40, 60],
  [15, 150],
  [50, -155],
  [-20, 35],
  [5, -15],
  [42, 65],
  [-45, -30],
  [5, 105],
  [55, 130],
  [-10, -90],
] as const;

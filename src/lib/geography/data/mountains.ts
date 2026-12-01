import { source, type GeographyLayerData } from "../contracts";
// Authored schematic centerlines checked against the cited regional imagery and
// descriptions. These are deliberately sparse cues, not surveyed range extents.
const ranges = [
  {
    name: "Andes",
    region: "Western South America",
    points: [
      [9, -71],
      [4, -74],
      [-1, -78],
      [-8, -77],
      [-15, -70],
      [-23, -67],
      [-33, -70],
      [-43, -72],
      [-52, -73],
    ],
  },
  {
    name: "Rockies",
    region: "Western Canada to New Mexico",
    points: [
      [57, -125],
      [52, -118],
      [47, -113],
      [43, -110],
      [39, -106],
      [35, -106],
    ],
  },
  {
    name: "Himalayas",
    region: "Southern edge of the Tibetan Plateau",
    points: [
      [35, 74],
      [33, 77],
      [30, 81],
      [28, 85],
      [27.5, 89],
      [28, 95],
    ],
  },
  {
    name: "Alps",
    region: "Central Europe",
    points: [
      [44, 7],
      [45, 6.5],
      [46, 8],
      [47, 11],
      [47, 14],
      [46, 15],
    ],
  },
] satisfies { name: string; region: string; points: [number, number][] }[];
export default {
  id: "mountains",
  title: "Approximate range locations",
  description:
    "Short schematic polylines show the general course of four mountain ranges. They do not show exact boundaries, elevations, individual summits or terrain. Coordinates are authored approximations checked against the sources below.",
  columns: ["Mountain range", "General location"],
  rows: ranges.map((range): [string, string] => [range.name, range.region]),
  lines: ranges.map(({ name, points }) => ({ name, points })),
  labels: ranges.map(({ name, points }) => ({
    text: name,
    at: [
      points[Math.floor(points.length / 2)][0] + 2,
      points[Math.floor(points.length / 2)][1],
    ] as [number, number],
  })),
  bands: [],
  sources: [
    source(
      "NASA · Bolivian Andes",
      "https://science.nasa.gov/earth/earth-observatory/bolivian-andes-8830/",
    ),
    source(
      "NPS · Rocky Mountain system",
      "https://home.nps.gov/articles/rockies.htm",
    ),
    source(
      "NASA · Snow in the Himalayas",
      "https://science.nasa.gov/earth/earth-observatory/snow-in-the-himalayas-87030/",
    ),
    source(
      "NASA · Spring snow cover in the Alps",
      "https://science.nasa.gov/earth/earth-observatory/spring-snow-cover-in-the-alps-87753/",
    ),
  ],
} satisfies GeographyLayerData;

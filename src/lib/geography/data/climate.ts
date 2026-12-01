import { latitudeCircle, source, type GeographyLayerData } from "../contracts";
export default {
  id: "climate",
  title: "Broad latitude zones",
  description:
    "Tropics and polar circles are rounded here to 23.5° and 66.5°. These broad latitude zones are not a Köppen climate map. Temperature and rainfall also vary with altitude, oceans and local conditions; latitude alone does not determine climate.",
  columns: ["Latitude zone", "Latitude range (rounded)"],
  rows: [
    ["Northern polar", "66.5° N–90° N"],
    ["Northern temperate", "23.5° N–66.5° N"],
    ["Tropical", "23.5° S–23.5° N"],
    ["Southern temperate", "66.5° S–23.5° S"],
    ["Southern polar", "90° S–66.5° S"],
  ],
  lines: [66.5, 23.5, -23.5, -66.5].map((lat) => ({
    name: `${Math.abs(lat)}° ${lat > 0 ? "N" : "S"}`,
    points: latitudeCircle(lat),
    dashed: true,
  })),
  labels: [
    { text: "Tropic · 23.5° N", at: [23.5, 0] },
    { text: "Tropic · 23.5° S", at: [-23.5, 0] },
    { text: "Polar circle · 66.5° N", at: [66.5, 0] },
    { text: "Polar circle · 66.5° S", at: [-66.5, 0] },
  ],
  bands: [
    { south: -90, north: -66.5, opacity: 0.12 },
    { south: -66.5, north: -23.5, opacity: 0.04 },
    { south: -23.5, north: 23.5, opacity: 0.09 },
    { south: 23.5, north: 66.5, opacity: 0.04 },
    { south: 66.5, north: 90, opacity: 0.12 },
  ],
  sources: [
    source(
      "NOAA · Latitude references",
      "https://oceanservice.noaa.gov/facts/latitude.html",
    ),
    source(
      "NOAA · Climate glossary",
      "https://www.psl.noaa.gov/enso/glossary.html",
    ),
    source(
      "NOAA · Climate zones and highlands",
      "https://www.noaa.gov/jetstream/global/climate-zones",
    ),
  ],
} satisfies GeographyLayerData;

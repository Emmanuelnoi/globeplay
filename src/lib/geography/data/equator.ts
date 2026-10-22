import { latitudeCircle, source, type GeographyLayerData } from "../contracts";
export default {
  id: "equator",
  title: "Equator · 0° latitude",
  description:
    "The equator divides the Northern and Southern Hemispheres. It is a geometric reference, not a country boundary.",
  columns: ["Reference", "Latitude"],
  rows: [
    ["Northern Hemisphere", "North of 0°"],
    ["Equator", "0°"],
    ["Southern Hemisphere", "South of 0°"],
  ],
  lines: [{ name: "Equator", points: latitudeCircle(0) }],
  labels: [-180, -135, -90, -45, 0, 45, 90, 135].map((lon) => ({
    text: "Equator · 0°",
    at: [0, lon],
  })),
  bands: [],
  sources: [
    source(
      "NOAA · What is latitude?",
      "https://oceanservice.noaa.gov/facts/latitude.html",
    ),
  ],
} satisfies GeographyLayerData;

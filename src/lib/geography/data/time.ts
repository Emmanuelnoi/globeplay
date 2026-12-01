import { source, type GeographyLayerData } from "../contracts";
export function offsetLabel(offset: number) {
  return `UTC${offset < 0 ? "−" : "+"}${Math.abs(offset)}`;
}
export function longitudeLabel(lon: number) {
  return lon === 0 ? "0°" : `${Math.abs(lon)}° ${lon < 0 ? "W" : "E"}`;
}
const offsets = Array.from({ length: 23 }, (_, i) => i - 11);
export default {
  id: "time",
  title: "Illustrative solar-time bands",
  description:
    "Each idealized 15° band represents one hour relative to Greenwich mean solar time, using UTC-style offset labels for teaching. These are not civil time-zone boundaries, legal offsets, live clocks or DST. At 180°, the split UTC−12 / UTC+12 band represents the same clock hour on adjacent dates; the real International Date Line bends away from this meridian.",
  columns: ["Teaching offset", "Longitude band"],
  rows: [
    ["UTC−12", "180° W–172.5° W (western half)"],
    ...offsets.map((n): [string, string] => [
      offsetLabel(n),
      `${longitudeLabel(n * 15 - 7.5)}–${longitudeLabel(n * 15 + 7.5)}`,
    ]),
    ["UTC+12", "172.5° E–180° E (eastern half)"],
  ],
  lines: Array.from({ length: 24 }, (_, i) => ({
    name: `Band boundary ${i + 1}`,
    points: Array.from({ length: 61 }, (_, j): [number, number] => [
      -90 + j * 3,
      -172.5 + i * 15,
    ]),
  })),
  labels: Array.from({ length: 24 }, (_, i) => ({
    text: i === 0 ? "UTC±12 · date split" : offsetLabel(i - 12),
    at: [-7, -180 + i * 15] as [number, number],
  })),
  bands: [],
  sources: [
    source(
      "NIST · Ideal time zones",
      "https://www.nist.gov/pml/time-and-frequency-division/popular-links/time-frequency-z/time-and-frequency-z-ti",
    ),
    source(
      "NIST · Longitude and solar time",
      "https://www.nist.gov/blogs/taking-measure/everyday-time-and-atomic-time-part-4",
    ),
    source(
      "NOAA · The International Date Line",
      "https://oceanservice.noaa.gov/facts/international-date-line.html",
    ),
  ],
} satisfies GeographyLayerData;

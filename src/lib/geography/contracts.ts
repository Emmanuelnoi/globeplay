import { z } from "zod";

export const GEOGRAPHY_LAYER_IDS = [
  "equator",
  "climate",
  "time",
  "mountains",
] as const;
export type GeographyLayerId = (typeof GEOGRAPHY_LAYER_IDS)[number];
export const LAYER_NAMES: Record<GeographyLayerId, string> = {
  equator: "Equator",
  climate: "Climate zones",
  time: "Time zones",
  mountains: "Mountain ranges",
};
const coordinate = z.tuple([
  z.number().finite().min(-90).max(90),
  z.number().finite().min(-180).max(180),
]);
export const geographyLayerSchema = z.object({
  id: z.enum(GEOGRAPHY_LAYER_IDS),
  title: z.string().min(1).max(80),
  description: z.string().min(1).max(700),
  columns: z.tuple([z.string(), z.string()]),
  rows: z
    .array(z.tuple([z.string(), z.string()]))
    .min(1)
    .max(30),
  lines: z
    .array(
      z.object({
        name: z.string().min(1).max(70),
        points: z.array(coordinate).min(2).max(181),
        dashed: z.boolean().optional(),
      }),
    )
    .max(26),
  labels: z
    .array(z.object({ text: z.string().min(1).max(40), at: coordinate }))
    .max(30),
  bands: z
    .array(
      z
        .object({
          south: z.number().min(-90).max(90),
          north: z.number().min(-90).max(90),
          opacity: z.number().min(0).max(0.15),
        })
        .refine((band) => band.south < band.north),
    )
    .max(5),
  sources: z
    .array(
      z.object({
        title: z.string(),
        url: z.url().startsWith("https://"),
        accessed: z.literal("2026-10-21"),
      }),
    )
    .min(1)
    .max(5),
});
export type GeographyLayerData = z.infer<typeof geographyLayerSchema>;
export function latitudeCircle(latitude: number): [number, number][] {
  return Array.from({ length: 181 }, (_, i) => [latitude, -180 + i * 2]);
}
export function source(
  title: string,
  url: string,
): GeographyLayerData["sources"][number] {
  return { title, url, accessed: "2026-10-21" };
}

/** Salvage valid visual flags; never read or write a progress envelope. */
export function parseLayerPreferences(value: unknown): GeographyLayerId[] {
  if (
    !value ||
    typeof value !== "object" ||
    !("version" in value) ||
    value.version !== 1 ||
    !("selected" in value) ||
    !Array.isArray(value.selected)
  )
    return [];
  const selected = value.selected;
  return GEOGRAPHY_LAYER_IDS.filter((id) => selected.includes(id));
}

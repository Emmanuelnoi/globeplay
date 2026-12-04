import { z } from "zod";
import { COUNTRY_IDENTITIES } from "../countries/country-identities";

const ids = new Set<string>(COUNTRY_IDENTITIES.map((country) => country.id));
const id = z
  .string()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
  .max(80);
const text = z.string().trim().min(1).max(4000);
export const expeditionCountrySchema = z
  .string()
  .refine((value) => ids.has(value), "Unknown canonical country ID");
const date = z.iso.date();
const country = expeditionCountrySchema;
const source = z.strictObject({
  id,
  title: text,
  url: z
    .url()
    .refine((value) => new URL(value).protocol === "https:", "HTTPS required"),
  accessedOn: date,
  publisher: text.optional(),
  publishedOn: z.union([date, z.literal("undated")]).optional(),
});
const common = {
  version: z.literal(1),
  prompt: text,
  accessiblePrompt: text,
  explanation: text,
  sourceIds: z.array(id).min(1).max(10),
  points: z.number().int().min(0).max(1000),
  hints: z
    .array(z.strictObject({ text, cost: z.number().int().min(0).max(1000) }))
    .max(3),
};
const option = z.strictObject({ id, label: text });
export const taskSchema = z.discriminatedUnion("type", [
  z.strictObject({
    ...common,
    type: z.literal("locate-country"),
    answerCountryId: country,
  }),
  z.strictObject({
    ...common,
    type: z.literal("multiple-choice"),
    options: z.array(option).min(2).max(6),
    answerId: id,
  }),
  z.strictObject({
    ...common,
    type: z.literal("order-places"),
    places: z
      .array(z.strictObject({ id, countryId: country, label: text }))
      .min(2)
      .max(8),
    answerOrder: z.array(id).min(2).max(8),
  }),
  z.strictObject({
    ...common,
    type: z.literal("compare-insight"),
    countryIds: z.array(country).min(2).max(4),
    metric: text,
    measurements: z
      .array(
        z.strictObject({
          countryId: country,
          label: text,
          value: z.number().finite(),
          unit: text,
        }),
      )
      .min(2)
      .max(4)
      .optional(),
    options: z.array(option).min(2).max(6),
    answerId: id,
  }),
  z.strictObject({
    ...common,
    type: z.literal("route-clue"),
    options: z.array(option).min(2).max(6),
    answerId: id,
  }),
]);
export const expeditionSchema = z
  .strictObject({
    schemaVersion: z.literal(1),
    id,
    contentVersion: z.number().int().positive(),
    title: text,
    learningObjective: text,
    topic: id,
    difficulty: z.enum(["introductory", "intermediate", "advanced"]),
    durationMinutes: z.number().int().min(1).max(120),
    locale: z.literal("en"),
    review: z.strictObject({
      status: z.enum(["draft", "reviewed"]),
      reviewedOn: date.optional(),
      reviewerRole: z.enum(["agent-editorial", "human-editorial"]).optional(),
      contentVersion: z.number().int().positive().optional(),
      contentDigest: z
        .string()
        .regex(/^[a-f0-9]{64}$/)
        .optional(),
      evidence: z.string().min(1).max(300).optional(),
      recordedOn: date.optional(),
    }),
    sources: z.array(source).min(1).max(50),
    prerequisiteIds: z.array(id).max(10),
    scoringVersion: z.literal(1),
    completionRule: z.literal("all-stops"),
    stamp: z.strictObject({
      id,
      title: text,
      description: text.optional(),
      mark: z
        .enum(["landmark", "capital", "border", "climate", "time"])
        .optional(),
    }),
    offlineAssets: z
      .array(
        z.strictObject({
          path: z
            .string()
            .regex(/^\/expeditions\/[a-z0-9/-]+\.(?:webp|png|svg|json)$/)
            .refine((value) => !value.includes("..") && !value.includes("//")),
          sha256: z.string().regex(/^[a-f0-9]{64}$/),
          bytes: z.number().int().positive().max(5_000_000),
        }),
      )
      .max(30),
    stops: z
      .array(
        z.strictObject({
          id,
          countryId: country,
          title: text,
          story: text,
          locationLabel: text.optional(),
          routeDescription: text.optional(),
          camera: z.strictObject({
            latitude: z.number().min(-90).max(90),
            longitude: z.number().min(-180).max(180),
            distance: z.number().min(2.5).max(20),
          }),
          routeFromStopId: id.optional(),
          task: taskSchema,
        }),
      )
      .min(3)
      .max(8),
  })
  .superRefine((pack, context) => {
    const issue = (path: (string | number)[], message: string) =>
      context.addIssue({ code: "custom", path, message });
    const unique = (values: string[], path: (string | number)[]) => {
      if (new Set(values).size !== values.length)
        issue(path, "Duplicate identity");
    };
    unique(
      pack.sources.map((item) => item.id),
      ["sources"],
    );
    unique(
      pack.stops.map((item) => item.id),
      ["stops"],
    );
    unique(
      pack.offlineAssets.map((item) => item.path),
      ["offlineAssets"],
    );
    unique(pack.prerequisiteIds, ["prerequisiteIds"]);
    if (pack.prerequisiteIds.includes(pack.id))
      issue(["prerequisiteIds"], "A pack cannot require itself");
    if (pack.review.status === "reviewed" && !pack.review.reviewedOn)
      issue(["review"], "Review date required");
    if (
      pack.offlineAssets.reduce((total, item) => total + item.bytes, 0) >
      20_000_000
    )
      issue(["offlineAssets"], "Pack exceeds offline asset budget");
    const sourceIds = new Set(pack.sources.map((item) => item.id));
    pack.stops.forEach((stop, index) => {
      const path = ["stops", index, "task"];
      if (
        stop.routeFromStopId !== undefined &&
        (index === 0 || stop.routeFromStopId !== pack.stops[index - 1].id)
      )
        issue(
          ["stops", index, "routeFromStopId"],
          "Route must start at the previous stop",
        );
      unique(stop.task.sourceIds, [...path, "sourceIds"]);
      if (stop.task.sourceIds.some((value) => !sourceIds.has(value)))
        issue([...path, "sourceIds"], "Missing source");
      if (stop.task.hints.some((hint) => hint.cost > stop.task.points))
        issue([...path, "hints"], "Hint cost exceeds task points");
      if ("options" in stop.task) {
        const answerId = stop.task.answerId;
        unique(
          stop.task.options.map((item) => item.id),
          [...path, "options"],
        );
        if (!stop.task.options.some((item) => item.id === answerId))
          issue([...path, "answerId"], "Answer must reference an option");
      }
      if (stop.task.type === "compare-insight")
        unique(stop.task.countryIds, [...path, "countryIds"]);
      if (stop.task.type === "compare-insight" && stop.task.measurements) {
        const countryIds = stop.task.countryIds;
        unique(
          stop.task.measurements.map((row) => row.countryId),
          [...path, "measurements"],
        );
        if (
          stop.task.measurements.length !== stop.task.countryIds.length ||
          stop.task.measurements.some(
            (row) => !countryIds.includes(row.countryId),
          )
        )
          issue(
            [...path, "measurements"],
            "Measurements must cover the compared countries",
          );
      }
      if (stop.task.type === "order-places") {
        const places = stop.task.places.map((item) => item.id);
        unique(places, [...path, "places"]);
        unique(stop.task.answerOrder, [...path, "answerOrder"]);
        if (
          places.length !== stop.task.answerOrder.length ||
          stop.task.answerOrder.some((value) => !places.includes(value))
        )
          issue(
            [...path, "answerOrder"],
            "Answer must be a permutation of places",
          );
      }
    });
  });

export type Expedition = z.infer<typeof expeditionSchema>;
export type ExpeditionTask = z.infer<typeof taskSchema>;
export const MAX_PACK_BYTES = 256_000;

export function completionKey(
  identity: string,
  pack: Pick<Expedition, "id" | "contentVersion">,
) {
  return JSON.stringify([identity, pack.id, pack.contentVersion]);
}

import { z } from "zod";

/** Gregorian dates only. Never let JavaScript silently normalize February 30. */
export const dailyDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((value) => {
    const [year, month, day] = value.split("-").map(Number);
    const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
    const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
    return (
      year >= 1 &&
      month >= 1 &&
      month <= 12 &&
      day >= 1 &&
      day <= days[month - 1]
    );
  }, "Invalid Gregorian date");
export const dailyVersionsSchema = z.strictObject({
  contentVersion: z.literal(1),
  generatorVersion: z.literal(1),
  scoringVersion: z.literal(1),
});
export const DAILY_VERSIONS = Object.freeze(
  dailyVersionsSchema.parse({
    contentVersion: 1,
    generatorVersion: 1,
    scoringVersion: 1,
  }),
);
export type DailyVersions = z.infer<typeof dailyVersionsSchema>;
export const dailyOwnerSchema = z.union([
  z.literal("device"),
  z
    .string()
    .refine(
      (value) =>
        value.startsWith("account:") &&
        z.uuid().safeParse(value.slice(8)).success,
      "Invalid local account namespace",
    ),
]);

/** Explicit offsets only for strings; numeric instants are epoch milliseconds. */
export function utcDailyDate(instant: Date | number | string): string {
  if (typeof instant === "string")
    z.iso.datetime({ offset: true }).parse(instant);
  const date = new Date(instant instanceof Date ? instant.getTime() : instant);
  if (!Number.isFinite(date.getTime())) throw new Error("Invalid UTC instant");
  return dailyDateSchema.parse(date.toISOString().slice(0, 10));
}

export function freezeDaily<T>(value: T): T {
  if (value && typeof value === "object" && !Object.isFrozen(value)) {
    for (const nested of Object.values(value)) freezeDaily(nested);
    Object.freeze(value);
  }
  return value;
}

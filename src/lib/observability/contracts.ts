import { z } from "zod";

export const productEventSchema = z.discriminatedUnion("name", [
  z.strictObject({
    name: z.literal("local_storage_health"),
    state: z.enum(["pressure", "missing-progress", "unavailable"]),
  }),
  z.strictObject({
    name: z.literal("workspace_mode_changed"),
    mode: z.enum(["explore", "quiz", "expeditions", "rankings"]),
  }),
  z.strictObject({
    name: z.literal("account_prompt_opened"),
    source: z.enum(["workspace_header", "navigation_rail"]),
  }),
  z.strictObject({
    name: z.literal("daily_journey"),
    action: z.enum(["started", "resumed", "completed", "shared"]),
    source: z.enum(["device", "competitive"]),
    challengeVersion: z.literal(1),
  }),
  z.strictObject({
    name: z.literal("competitive_quiz"),
    action: z.enum(["started", "resumed", "completed"]),
    mode: z.enum(["find-country", "capital-match", "flag-id", "facts-guess"]),
    scoringVersion: z.literal(1),
  }),
  z.strictObject({
    name: z.literal("rankings_viewed"),
    mode: z.enum([
      "daily-world",
      "find-country",
      "capital-match",
      "flag-id",
      "facts-guess",
    ]),
    period: z.enum(["daily", "weekly", "monthly", "all-time"]),
    state: z.enum(["ready", "empty", "offline", "unavailable", "error"]),
  }),
]);

export type ProductEvent = z.infer<typeof productEventSchema>;

export interface ObservabilityAdapter {
  captureEvent(event: ProductEvent): void;
  captureError(
    error: unknown,
    context?: Readonly<Record<string, string>>,
  ): void;
}

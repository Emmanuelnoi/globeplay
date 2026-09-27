import { z } from "zod";

export const productEventSchema = z.discriminatedUnion("name", [
  z.object({
    name: z.literal("workspace_mode_changed"),
    mode: z.enum(["explore", "quiz", "expeditions", "rankings"]),
  }),
  z.object({
    name: z.literal("account_prompt_opened"),
    source: z.enum(["workspace_header", "mobile_navigation"]),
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

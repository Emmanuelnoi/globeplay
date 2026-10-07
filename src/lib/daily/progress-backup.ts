import { z } from "zod";
import { dailyOwnerSchema, dailyDateSchema } from "./contracts";
import { parseDailyMetadata } from "./progress-repository";

/** Unknown device formats fail closed; even future account records stay private. */
export function dailyMetadataScope(raw: unknown): "device" | "account" | null {
  if (
    !raw ||
    typeof raw !== "object" ||
    !("id" in raw) ||
    typeof raw.id !== "string" ||
    !raw.id.startsWith("daily-progress:")
  )
    return null;
  const identity = z
    .tuple([
      dailyOwnerSchema,
      dailyDateSchema,
      z.number().int().positive(),
      z.number().int().positive(),
      z.number().int().positive(),
    ])
    .parse(JSON.parse(raw.id.slice("daily-progress:".length)));
  if (identity[0] !== "device") return "account";
  parseDailyMetadata(raw);
  return "device";
}

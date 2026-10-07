import { dailyDateSchema } from "../daily/contracts";
import type { RankingQuery } from "./contracts";

const DAY = 86_400_000;
/** Calendar dates and exclusive bounds; independent of host timezone/DST. */
export function rankingPeriod(
  date: string,
  period: RankingQuery["period"],
): { start: string; end: string } | null {
  const day = dailyDateSchema.parse(date);
  const instant = new Date(`${day}T00:00:00.000Z`);
  const isoDay = (value: Date) =>
    dailyDateSchema.parse(value.toISOString().slice(0, 10));
  if (period === "all-time") return null;
  if (period === "daily")
    return { start: day, end: isoDay(new Date(instant.getTime() + DAY)) };
  if (period === "weekly") {
    const monday = new Date(
      instant.getTime() - ((instant.getUTCDay() + 6) % 7) * DAY,
    );
    return {
      start: isoDay(monday),
      end: isoDay(new Date(monday.getTime() + 7 * DAY)),
    };
  }
  if (period !== "monthly") throw new Error("Unsupported ranking period");
  const first = new Date(instant);
  first.setUTCDate(1);
  const next = new Date(first);
  next.setUTCMonth(next.getUTCMonth() + 1);
  return { start: isoDay(first), end: isoDay(next) };
}

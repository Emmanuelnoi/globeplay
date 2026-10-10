import { dailyDateSchema, freezeDaily } from "./contracts";

const ordinal = (date: string) =>
  Math.floor(new Date(`${date}T00:00:00Z`).getTime() / 86_400_000);

/** Local learning history, not ranked proof. Duplicates/future dates do not inflate streaks. */
export function dailyStreak(completedDates: readonly string[], today: string) {
  dailyDateSchema.parse(today);
  const todayOrdinal = ordinal(today);
  const days = new Set(
    completedDates
      .filter((date) => dailyDateSchema.safeParse(date).success)
      .map(ordinal)
      .filter((day) => day <= todayOrdinal),
  );
  const ordered = [...days].sort((a, b) => a - b);
  let longest = 0,
    chain = 0,
    previous: number | undefined;
  for (const day of ordered) {
    chain = previous !== undefined && day === previous + 1 ? chain + 1 : 1;
    longest = Math.max(longest, chain);
    previous = day;
  }
  let current = 0;
  let cursor = days.has(todayOrdinal) ? todayOrdinal : todayOrdinal - 1;
  while (days.has(cursor)) {
    current++;
    cursor--;
  }
  return freezeDaily({
    current,
    longest,
    totalCompletedDates: days.size,
    completedToday: days.has(todayOrdinal),
  });
}

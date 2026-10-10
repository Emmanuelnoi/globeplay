import { expect, it } from "vitest";
import {
  formatDate,
  formatDateTime,
  formatDuration,
  formatSeconds,
  formatCountdown,
} from "./format-date-time";
it("formats date-only keys in UTC without shifting the challenge date", () => {
  expect(formatDate("2026-10-09")).toBe("Oct 9, 2026");
  expect(formatDate("2026-10-09T23:30:00-07:00")).toBe("Oct 10, 2026");
  expect(formatDateTime("2026-10-09T23:30:00Z")).toContain("11:30 PM UTC");
  expect(formatDate("invalid")).toBe("Not available");
});
it("formats duration rollover and keeps countdowns from expiring early", () => {
  expect(formatDuration(83000)).toBe("1:23");
  expect(formatDuration(3599999)).toBe("1:00:00");
  expect(formatDuration(-100)).toBe("0:00");
  expect(formatSeconds(12500)).toBe("12.5");
  expect(formatCountdown(1001)).toBe(2);
  expect(formatCountdown(0)).toBe(0);
});

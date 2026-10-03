import { describe, expect, it } from "vitest";
import { BASE_POINTS, QUESTION_TIME_LIMITS, scoreAnswer } from "./scoring";
import { DIFFICULTIES } from "./contracts";

describe("Angular scoring parity", () => {
  it.each([
    ["easy", 0, 150],
    ["easy", 30_000, 125],
    ["easy", 59_999, 100],
    ["medium", 0, 300],
    ["medium", 22_500, 250],
    ["medium", 45_000, 200],
    ["hard", 0, 600],
    ["hard", 15_000, 500],
    ["hard", 30_000, 400],
  ] as const)("%s at %ims = %i", (difficulty, elapsed, expected) => {
    expect(scoreAnswer(difficulty, true, elapsed).totalPoints).toBe(expected);
    expect(scoreAnswer(difficulty, false, elapsed).totalPoints).toBe(0);
  });
  it.each(DIFFICULTIES)(
    "matches the legacy formula across the entire %s time window",
    (difficulty) => {
      const base = BASE_POINTS[difficulty];
      const limit = QUESTION_TIME_LIMITS[difficulty];
      for (let elapsed = 0; elapsed <= limit + 1; elapsed++) {
        // Independently transcribed from Angular QuizStateService.calculateScore.
        const expected =
          base +
          Math.round(base * 0.5 * (Math.max(0, limit - elapsed) / limit));
        expect(scoreAnswer(difficulty, true, elapsed).totalPoints).toBe(
          expected,
        );
      }
    },
  );
  it("rejects corrupt elapsed values rather than awarding NaN or inflated points", () => {
    for (const elapsed of [-1, NaN, Infinity])
      expect(() => scoreAnswer("easy", true, elapsed)).toThrow();
  });
});

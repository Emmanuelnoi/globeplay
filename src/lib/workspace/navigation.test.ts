import { expect, it } from "vitest";
import { learningDestination } from "./navigation";

it("opens a suggested journey without retaining an incompatible daily or ranked task", () => {
  const current = new URL(
    "https://example.test/?mode=quiz&daily=2026-10-26&ranked=quiz&quizView=review&game=mystery&compare=FR,JP&travel=instant",
  );
  const { url, mode } = learningDestination(current, {
    kind: "expedition",
    id: "capital-relay",
  });
  expect(mode).toBe("expeditions");
  expect(url.searchParams.get("expedition")).toBe("capital-relay");
  expect(url.searchParams.get("compare")).toBe("FR,JP");
  expect(url.searchParams.get("travel")).toBe("instant");
  for (const key of ["daily", "ranked", "quizView", "game"])
    expect(url.searchParams.has(key)).toBe(false);
  expect(current.searchParams.get("mode")).toBe("quiz");
});

it("makes saved review addressable and clears it for a normal quiz entry", () => {
  const review = learningDestination(
    new URL("https://example.test/?expedition=capital-relay"),
    { kind: "quiz", view: "review" },
  );
  expect(review.url.searchParams.get("quizView")).toBe("review");
  expect(review.url.searchParams.has("expedition")).toBe(false);
  expect(
    learningDestination(review.url, { kind: "quiz" }).url.searchParams.has(
      "quizView",
    ),
  ).toBe(false);
});

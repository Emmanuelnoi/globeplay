import { expect, it } from "vitest";
import { EXPEDITION_CATALOG } from "./catalog";
import { pack } from "./content/authoring";
import { editorialRevisionIssues } from "./editorial";
import { createExpeditionRepository } from "./repository";

it("requires explicit review and detects content edits without overwriting historical approval dates", async () => {
  const current = (await EXPEDITION_CATALOG[0].load()) as Awaited<
    ReturnType<typeof pack>
  >;
  expect(await editorialRevisionIssues(current)).toEqual([]);
  const fresh = pack(
    {
      id: "new",
      title: current.title,
      learningObjective: current.learningObjective,
      topic: current.topic,
      difficulty: current.difficulty,
      durationMinutes: current.durationMinutes,
      stamp: current.stamp,
    },
    current.sources,
    current.stops,
  );
  expect(fresh.review).toEqual({ status: "draft" });
  const edited = structuredClone(current);
  edited.stops[0].story += " Changed.";
  expect(await editorialRevisionIssues(edited)).toEqual([
    "Content changed after its editorial review record",
  ]);
  const repository = createExpeditionRepository([
    { id: edited.id, contentVersion: 2, load: async () => edited },
  ]);
  expect(await repository.load(edited.id)).toMatchObject({
    status: "unavailable",
    reason: "unreviewed",
  });
  expect(current.review.reviewedOn).toBe("2026-10-13");
});

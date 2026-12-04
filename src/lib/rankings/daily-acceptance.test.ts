// @vitest-environment node
import { expect, it } from "vitest";
import { generateDailyChallenge } from "../daily/challenge";
import {
  initialRankedDailyCheckpoint,
  advanceRankedDailyRun,
  rankedDailyRunView,
  type DailyRun,
} from "./daily-acceptance";

const owner = "11111111-1111-4111-8111-111111111111";
function run(): DailyRun {
  return {
    id: "22222222-2222-4222-8222-222222222222",
    ownerId: owner,
    date: "2026-10-05",
    revision: 1,
    checkpoint: initialRankedDailyCheckpoint(owner, "2026-10-05"),
  };
}
it("binds stored checkpoints to verified owners and rejects client totals/checkpoints", () => {
  const issued = run();
  expect(
    advanceRankedDailyRun(issued, issued.id, {
      type: "hint",
      stageId: "locate",
    }),
  ).toBeNull();
  for (const action of [
    { type: "answer", stageId: "locate", answer: "CAN", score: 300 },
    { type: "answer", stageId: "locate", answer: "CAN", hintIndices: [] },
    { type: "answer", stageId: "route", answer: "CAN" },
    { type: "continue" },
    { checkpoint: issued.checkpoint },
  ])
    expect(advanceRankedDailyRun(issued, owner, action)).toBeNull();
  expect(
    advanceRankedDailyRun(
      { ...issued, checkpoint: { ...issued.checkpoint, owner: "device" } },
      owner,
      { type: "hint", stageId: "locate" },
    ),
  ).toBeNull();
});
it("retains server-recorded hint costs and accepts only ordered completion", () => {
  let issued = run();
  const challenge = generateDailyChallenge(issued.date);
  for (const stage of challenge.stages) {
    const hinted = advanceRankedDailyRun(issued, owner, {
      type: "hint",
      stageId: stage.id,
    })!;
    expect(hinted.acceptance).toBeNull();
    issued = {
      ...issued,
      checkpoint: hinted.checkpoint,
      revision: issued.revision + 1,
    };
    expect(
      advanceRankedDailyRun(issued, owner, { type: "hint", stageId: stage.id }),
    ).toBeNull();
    const task = stage.task;
    const answer =
      task.type === "locate-country"
        ? task.answerCountryId
        : "answerId" in task
          ? task.answerId
          : "";
    const answered = advanceRankedDailyRun(issued, owner, {
      type: "answer",
      stageId: stage.id,
      answer,
    })!;
    expect(answered.acceptance).toBeNull();
    expect(answered.checkpoint.attempts.at(-1)?.hintIndices).toEqual([0]);
    issued = {
      ...issued,
      checkpoint: answered.checkpoint,
      revision: issued.revision + 1,
    };
    expect(
      advanceRankedDailyRun(issued, owner, {
        type: "answer",
        stageId: stage.id,
        answer,
      }),
    ).toBeNull();
    const continued = advanceRankedDailyRun(issued, owner, {
      type: "continue",
    })!;
    issued = {
      ...issued,
      checkpoint: continued.checkpoint,
      revision: issued.revision + 1,
    };
    if (stage.id === "route")
      expect(continued.acceptance).toEqual({ score: 240, correctAnswers: 3 });
    else expect(continued.acceptance).toBeNull();
  }
  expect(advanceRankedDailyRun(issued, owner, { type: "continue" })).toBeNull();
  expect(rankedDailyRunView(issued).result).toEqual({
    score: 240,
    correctAnswers: 3,
    totalQuestions: 3,
  });
});
it("projects only the reached stage, without keys, explanations or undisclosed hints", () => {
  const issued = run();
  const view = rankedDailyRunView(issued);
  const serialized = JSON.stringify(view);
  expect(view).not.toHaveProperty("ownerId");
  expect(view).not.toHaveProperty("checkpoint");
  expect(view.task?.id).toBe("locate");
  for (const name of [
    "answerCountryId",
    "answerId",
    "explanation",
    "hints",
    "compare-insight",
    "route-clue",
  ])
    expect(serialized).not.toContain(name);
  expect(view.task?.hint).toBeNull();
});
it("withholds sources that could name an answer until its stage is answered", () => {
  const issued = run();
  const challenge = generateDailyChallenge(issued.date);
  const before = rankedDailyRunView(issued);
  expect(before.sources).toEqual([]);
  expect(before.task?.task.sourceIds).toEqual([]);
  const answered = advanceRankedDailyRun(issued, owner, {
    type: "answer",
    stageId: "locate",
    answer: "USA",
  })!;
  const after = rankedDailyRunView({
    ...issued,
    checkpoint: answered.checkpoint,
    revision: issued.revision + 1,
  });
  expect(after.sources.map(({ id }) => id)).toEqual(
    challenge.stages[0].task.sourceIds,
  );
});

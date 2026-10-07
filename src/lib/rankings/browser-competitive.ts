import { z } from "zod";
import { dailyDateSchema } from "../daily/contracts";
import { expeditionCountrySchema } from "../expeditions/contracts";

const text = z.string().min(1).max(4000);
const modes = z.enum([
  "find-country",
  "capital-match",
  "flag-id",
  "facts-guess",
]);
const common = {
  version: z.literal(1),
  prompt: text,
  accessiblePrompt: text,
  sourceIds: z.array(text).max(6),
  points: z.literal(100),
};
const option = z.strictObject({ id: text, label: text });
const task = z.discriminatedUnion("type", [
  z.strictObject({ ...common, type: z.literal("locate-country") }),
  z.strictObject({
    ...common,
    type: z.literal("route-clue"),
    options: z.array(option).min(2).max(6),
  }),
  z.strictObject({
    ...common,
    type: z.literal("compare-insight"),
    countryIds: z.array(expeditionCountrySchema).min(2).max(4),
    metric: text,
    options: z.array(option).min(2).max(6),
    measurements: z
      .array(
        z.strictObject({
          countryId: expeditionCountrySchema,
          label: text,
          value: z.number().finite(),
          unit: text,
        }),
      )
      .max(4)
      .optional(),
  }),
]);
export const dailyRunViewSchema = z
  .strictObject({
    id: z.uuid(),
    date: dailyDateSchema,
    revision: z.number().int().positive(),
    contentVersion: z.literal(1),
    generatorVersion: z.literal(1),
    scoringVersion: z.literal(1),
    phase: z.enum(["answering", "feedback", "complete"]),
    completedStages: z.number().int().min(0).max(3),
    task: z
      .strictObject({
        id: z.enum(["locate", "compare", "route"]),
        task,
        hint: text.nullable(),
      })
      .nullable(),
    sources: z
      .array(
        z.strictObject({
          id: text,
          title: text,
          publisher: text,
          url: z.url().refine((url) => url.startsWith("https://")),
          publishedOn: z.literal("undated"),
          accessedOn: dailyDateSchema,
        }),
      )
      .max(6),
    feedback: z
      .strictObject({
        answer: z.union([text, z.array(text).max(8)]),
        correctAnswer: z.union([text, z.array(text).max(8)]),
        correct: z.boolean(),
        earnedPoints: z.number().int().min(0).max(100),
        possiblePoints: z.number().int().min(0).max(100),
        hintIndices: z.array(z.literal(0)).max(1),
        explanation: text,
      })
      .nullable(),
    result: z
      .strictObject({
        score: z.number().int().min(0).max(300),
        correctAnswers: z.number().int().min(0).max(3),
        totalQuestions: z.literal(3),
      })
      .nullable(),
  })
  .superRefine((run, ctx) => {
    if (
      run.task &&
      (["locate", "compare", "route"][run.completedStages] !== run.task.id ||
        ["locate-country", "compare-insight", "route-clue"][
          run.completedStages
        ] !== run.task.task.type)
    )
      ctx.addIssue({ code: "custom", message: "Invalid daily stage" });
    if (
      run.feedback &&
      (run.feedback.earnedPoints > run.feedback.possiblePoints ||
        (!run.feedback.correct && run.feedback.earnedPoints !== 0))
    )
      ctx.addIssue({ code: "custom", message: "Invalid daily feedback" });
    if (
      (run.phase === "answering" &&
        (!run.task ||
          run.feedback ||
          run.result ||
          run.completedStages === 3)) ||
      (run.phase === "feedback" &&
        (!run.feedback ||
          run.task ||
          run.result ||
          run.completedStages === 0)) ||
      (run.phase === "complete" &&
        (!run.result || run.task || run.feedback || run.completedStages !== 3))
    )
      ctx.addIssue({ code: "custom", message: "Invalid daily phase" });
  });
export const quizRunViewSchema = z
  .strictObject({
    id: z.uuid(),
    mode: modes,
    date: dailyDateSchema,
    revision: z.number().int().positive(),
    phase: z.enum(["answering", "feedback", "complete"]),
    index: z.number().int().min(0).max(9),
    totalQuestions: z.literal(10),
    remainingMilliseconds: z.number().int().min(0).max(45000),
    question: z
      .strictObject({
        id: text,
        type: modes,
        prompt: text,
        choices: z.array(text).min(2).max(6).optional(),
        flagCode: z
          .string()
          .regex(/^[a-zA-Z]{2}$/)
          .optional(),
      })
      .nullable(),
    feedback: z
      .strictObject({
        answer: z.string().max(4000).nullable(),
        correctAnswer: text,
        isCorrect: z.boolean(),
        pointsEarned: z.number().int().min(0).max(300),
        explanation: text,
        countryId: expeditionCountrySchema,
      })
      .nullable(),
    result: z
      .strictObject({
        score: z.number().int().min(0).max(3000),
        correctAnswers: z.number().int().min(0).max(10),
        totalQuestions: z.literal(10),
      })
      .nullable(),
  })
  .superRefine((run, ctx) => {
    if (
      (run.phase === "answering" &&
        (!run.question || run.feedback || run.result || run.index >= 10)) ||
      (run.phase === "feedback" &&
        (!run.feedback || run.question || run.result)) ||
      (run.phase === "complete" &&
        (!run.result || run.question || run.feedback || run.index !== 9)) ||
      (run.result && run.result.score > run.result.correctAnswers * 300) ||
      (run.feedback &&
        !run.feedback.isCorrect &&
        run.feedback.pointsEarned !== 0)
    )
      ctx.addIssue({ code: "custom", message: "Invalid quiz phase" });
    if (
      run.question &&
      (run.question.type !== run.mode ||
        (run.mode !== "find-country" && !run.question.choices) ||
        (run.mode === "flag-id" && !run.question.flagCode))
    )
      ctx.addIssue({ code: "custom", message: "Invalid quiz format" });
  });
export type DailyView = z.infer<typeof dailyRunViewSchema>;
export type QuizView = z.infer<typeof quizRunViewSchema>;
export type CompetitiveKind = "daily" | "quiz";
export type CompetitiveView = DailyView | QuizView;
export const competitiveStatusSchema = z.strictObject({
  daily: z.boolean(),
  quiz: z.boolean(),
  rankings: z.boolean(),
  signedIn: z.boolean(),
});

export async function competitiveStatus(signal?: AbortSignal) {
  const response = await fetch("/api/competitive-status", {
    credentials: "same-origin",
    cache: "no-store",
    referrerPolicy: "no-referrer",
    signal,
  });
  if (!response.ok)
    throw new Error("Ranked play is unavailable. Local practice is unchanged.");
  return competitiveStatusSchema.parse(await response.json());
}

export async function sendCompetitiveRequest(
  kind: CompetitiveKind,
  payload: Readonly<Record<string, unknown>>,
  signal?: AbortSignal,
): Promise<CompetitiveView> {
  const response = await fetch(
    kind === "daily" ? "/api/daily" : "/api/competitive-quiz",
    {
      method: "POST",
      credentials: "same-origin",
      cache: "no-store",
      referrerPolicy: "no-referrer",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal,
    },
  );
  if (!response.ok)
    throw new Error(
      response.status === 410
        ? "This ranked run expired. Exit to local practice, or resume to check its final server state."
        : response.status === 409
          ? "This run changed in another tab. Resume authoritative progress, or retry the exact pending request."
          : response.status === 401
            ? "Sign in again to the original account before resuming this ranked run."
            : "Ranked play is unavailable. Your pending request is retained; local practice is unchanged.",
    );
  const raw: unknown = await response.json();
  const envelope =
    kind === "daily"
      ? z
          .strictObject({
            source: z.literal("server-daily-v1"),
            run: dailyRunViewSchema,
          })
          .parse(raw)
      : z
          .strictObject({
            source: z.literal("server-quiz-v1"),
            run: quizRunViewSchema,
          })
          .parse(raw);
  if (payload.operation !== "issue" && envelope.run.id !== payload.runId)
    throw new Error("Unexpected ranked run. Resume your original run.");
  return envelope.run;
}

const pointer = z.strictObject({ runId: z.uuid() });
export function competitivePointerKey(
  owner: string,
  kind: CompetitiveKind,
  format: string,
) {
  z.uuid().parse(owner);
  return `gp-ranked:${kind}:${owner}:${format}`;
}
export function readCompetitivePointer(key: string) {
  try {
    const raw = sessionStorage.getItem(key);
    if (!raw) return null;
    return pointer.parse(JSON.parse(raw)).runId;
  } catch {
    return null;
  }
}
export function saveCompetitivePointer(key: string, runId: string) {
  try {
    sessionStorage.setItem(key, JSON.stringify(pointer.parse({ runId })));
    return true;
  } catch {
    return false;
  }
}

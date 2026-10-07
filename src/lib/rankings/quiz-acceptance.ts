import { randomUUID } from "node:crypto";
import { z } from "zod";
import { dailyDateSchema, utcDailyDate } from "../daily/contracts";
import { QUIZ_MODES } from "../quiz/contracts";
import { generateQuiz } from "../quiz/question-generator";

const quizQuestionSchema = z.strictObject({
  id: z.string().min(1).max(80),
  type: z.enum(QUIZ_MODES),
  prompt: z.string().min(1).max(240),
  correctAnswer: z.string().min(1).max(120),
  choices: z.array(z.string().min(1).max(120)).min(2).max(8).optional(),
  explanation: z.string().min(1).max(500),
  concept: z.string().min(1).max(160),
  metadata: z.strictObject({
    countryId: z.string().min(1).max(8),
    countryName: z.string().min(1).max(120),
    flagCode: z
      .string()
      .regex(/^[A-Z]{2}$/)
      .optional(),
    flagEmoji: z.string().max(8).optional(),
    factType: z.string().max(40).optional(),
    factValue: z.number().finite().optional(),
    direction: z.enum(["highest", "lowest"]).optional(),
  }),
});

export const rankedQuizFeedbackSchema = z.strictObject({
  answer: z.string().min(1).max(120),
  correctAnswer: z.string().min(1).max(120),
  isCorrect: z.boolean(),
  pointsEarned: z.number().int().min(0).max(300),
  explanation: z.string().min(1).max(500),
  countryId: z.string().min(1).max(8),
});

export const rankedQuizRunSchema = z
  .strictObject({
    id: z.uuid(),
    ownerId: z.uuid(),
    mode: z.enum(QUIZ_MODES),
    date: dailyDateSchema,
    revision: z.number().int().positive(),
    phase: z.enum(["answering", "feedback", "complete"]),
    index: z.number().int().min(0).max(9),
    score: z.number().int().min(0).max(3000),
    correctAnswers: z.number().int().min(0).max(10),
    questionStartedAt: z.iso.datetime({ offset: true }),
    serverNow: z.iso.datetime({ offset: true }),
    questions: z.array(quizQuestionSchema).length(10),
    feedback: rankedQuizFeedbackSchema.nullable(),
  })
  .superRefine((run, context) => {
    if (
      run.questions.some((question) => question.type !== run.mode) ||
      (run.phase === "answering" && run.feedback !== null) ||
      (run.phase === "feedback" && run.feedback === null) ||
      (run.phase === "complete" && run.index !== 9)
    )
      context.addIssue({ code: "custom", message: "Invalid ranked quiz run" });
  });
export type RankedQuizRun = z.infer<typeof rankedQuizRunSchema>;

export const rankedQuizActionSchema = z.discriminatedUnion("type", [
  z.strictObject({
    type: z.literal("answer"),
    answer: z.string().trim().min(1).max(80),
  }),
  z.strictObject({ type: z.literal("skip") }),
  z.strictObject({ type: z.literal("continue") }),
]);
export type RankedQuizAction = z.infer<typeof rankedQuizActionSchema>;

export function createRankedQuizQuestions(mode: (typeof QUIZ_MODES)[number]) {
  return generateQuiz({
    mode,
    difficulty: "medium",
    questionCount: 10,
    seed: randomUUID(),
  }).questions;
}

export function rankedQuizRunView(rawRun: RankedQuizRun) {
  const run = rankedQuizRunSchema.parse(rawRun);
  const question = run.phase === "answering" ? run.questions[run.index] : null;
  const remainingMilliseconds =
    run.phase === "answering"
      ? Math.max(
          0,
          45_000 -
            Math.max(
              0,
              new Date(run.serverNow).getTime() -
                new Date(run.questionStartedAt).getTime(),
            ),
        )
      : 0;
  return {
    id: run.id,
    mode: run.mode,
    date: run.date,
    revision: run.revision,
    phase: run.phase,
    index: run.index,
    totalQuestions: 10 as const,
    remainingMilliseconds,
    question: question
      ? {
          id: question.id,
          type: question.type,
          prompt: question.prompt,
          ...(question.choices ? { choices: question.choices } : {}),
          ...(question.metadata.flagCode
            ? { flagCode: question.metadata.flagCode }
            : {}),
        }
      : null,
    feedback: run.phase === "feedback" ? run.feedback : null,
    result:
      run.phase === "complete"
        ? {
            score: run.score,
            correctAnswers: run.correctAnswers,
            totalQuestions: 10 as const,
          }
        : null,
  };
}

export type RankedQuizView = ReturnType<typeof rankedQuizRunView>;

export function rankedQuizDate(now: Date = new Date()) {
  return utcDailyDate(now);
}

export type RankedQuizCommit = {
  ownerId: string;
  runId: string;
  expectedRevision: number;
  requestId: string;
  fingerprint: string;
  action: RankedQuizAction;
};

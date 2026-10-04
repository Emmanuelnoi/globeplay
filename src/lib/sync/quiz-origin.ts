import { quizOriginPayloadSchema } from "@/lib/storage/account-ownership";
export const quizOriginSchema = quizOriginPayloadSchema;
export function readQuizOrigin(
  row: { schemaVersion: number; kind?: string; payload?: unknown } | undefined,
) {
  if (!row) return null;
  if (row.schemaVersion !== 1 || row.kind !== "cloud-quiz-origin")
    throw new Error("Unsupported quiz attribution; retained");
  return quizOriginSchema.parse(row.payload);
}
export const CURRENT_QUIZ_CONTENT = "catalog-v1-generator-1";
export const CURRENT_QUIZ_SCORING = "quiz-scoring-v1";

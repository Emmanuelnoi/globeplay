import { z } from "zod";
import type { ProgressConnection } from "../storage/database";
import { openProgressDatabase } from "../storage/database";
import { sessionSchema, type Session } from "../storage/schemas";
import { encodeStoredValue } from "../storage/checksum";
import { parseQuizJournal, quizQuestionSchema } from "../quiz/journal";
import { completedSession } from "../quiz/quiz-reducer";
import { isOutdatedFactQuestion } from "../quiz/fact-quality";
import type { QuizState } from "../quiz/quiz-reducer";
import type { QuizQuestion } from "../quiz/contracts";
import type { IDBPTransaction } from "idb";
import type { ProgressDatabase } from "../storage/database";

export const REVIEW_DAY = 86_400_000;
const text = z.string().min(1).max(2000);
const seedPayload = z.strictObject({
  contentVersion: z.literal(1),
  sessionId: text,
  completedAt: z.number().int().nonnegative(),
  question: quizQuestionSchema,
});
const attemptPayload = z.strictObject({
  seedId: text,
  previous: z.string(),
  answeredAt: z.number().int().nonnegative(),
  answer: text,
});
const seedSchema = z.strictObject({
  id: text,
  schemaVersion: z.literal(1),
  kind: z.literal("learning-review-seed"),
  payload: seedPayload,
});
const attemptSchema = z.strictObject({
  id: text,
  schemaVersion: z.literal(1),
  kind: z.literal("learning-review-attempt"),
  payload: attemptPayload,
});
export const reviewMetadataSchema = z.union([seedSchema, attemptSchema]);
export type ReviewMetadata = z.infer<typeof reviewMetadataSchema>;
type Seed = z.infer<typeof seedSchema>;
export type ReviewItem = {
  id: string;
  concept: string;
  question: QuizQuestion;
  completedAt: number;
  dueAt: number;
  revision: string;
  attempts: number;
  recalledLater: boolean;
};
export function parseReviewMetadata(raw: unknown): ReviewMetadata | null {
  if (
    !raw ||
    typeof raw !== "object" ||
    !("id" in raw) ||
    typeof raw.id !== "string" ||
    !raw.id.startsWith("learning-review-")
  )
    return null;
  const row = reviewMetadataSchema.parse(raw);
  if (
    row.kind === "learning-review-seed" &&
    row.id !== seedId(row.payload.sessionId, row.payload.question.id)
  )
    throw new Error("Review seed identity mismatch");
  if (
    row.kind === "learning-review-attempt" &&
    !/^learning-review-attempt:[a-f0-9-]{36}$/.test(row.id)
  )
    throw new Error("Review attempt identity mismatch");
  return row;
}
const seedId = (sessionId: string, questionId: string) =>
  `learning-review-seed:${JSON.stringify([sessionId, questionId])}`;
const conceptId = (question: QuizQuestion) =>
  JSON.stringify([
    1,
    question.type,
    question.metadata.countryId,
    question.concept,
    question.metadata.factType ?? "",
    question.metadata.direction ?? "",
  ]);

export function assertReviewHistory(rows: ReviewMetadata[]) {
  const seeds = rows.filter(
    (row): row is Seed => row.kind === "learning-review-seed",
  );
  const ids = new Set(rows.map((row) => row.id));
  if (ids.size !== rows.length) throw new Error("Duplicate review records");
  for (const row of rows)
    if (
      row.kind === "learning-review-attempt" &&
      !seeds.some((seed) => seed.id === row.payload.seedId)
    )
      throw new Error("Review source is missing");
  for (const seed of seeds) {
    let previous = "",
      due = seed.payload.completedAt + REVIEW_DAY,
      interval = REVIEW_DAY;
    const attempts = rows
      .filter(
        (row): row is z.infer<typeof attemptSchema> =>
          row.kind === "learning-review-attempt" &&
          row.payload.seedId === seed.id,
      )
      .sort(
        (a, b) =>
          a.payload.answeredAt - b.payload.answeredAt ||
          a.id.localeCompare(b.id),
      );
    for (const row of attempts) {
      if (row.payload.previous !== previous || row.payload.answeredAt < due)
        throw new Error("Conflicting review history; restore refused");
      interval =
        row.payload.answer === seed.payload.question.correctAnswer
          ? Math.min(interval * 3, REVIEW_DAY * 30)
          : REVIEW_DAY;
      due = row.payload.answeredAt + interval;
      previous = row.id;
    }
  }
}

/** Called inside the canonical completion transaction, never for imported history. */
export function reviewSeeds(state: QuizState): Seed[] {
  if (state.status !== "completed" || state.configuration.practice) return [];
  const completedAt = state.lastEventAt;
  return state.questions
    .filter((question) =>
      state.results.some(
        (result) => result.questionId === question.id && !result.isCorrect,
      ),
    )
    .map((question) =>
      seedSchema.parse({
        id: seedId(state.sessionId, question.id),
        schemaVersion: 1,
        kind: "learning-review-seed",
        payload: {
          contentVersion: 1,
          sessionId: state.sessionId,
          completedAt,
          question,
        },
      }),
    );
}

function eligible(
  seed: Seed,
  sessions: Map<string, Session>,
  metadata: Map<string, unknown>,
) {
  const session = sessions.get(seed.payload.sessionId);
  if (
    !session?.data.completed ||
    !session.data.endTime ||
    Date.parse(session.data.endTime) !== seed.payload.completedAt ||
    session.data.configuration.practice ||
    metadata.has(`cloud-quiz-origin:${seed.payload.sessionId}`) ||
    metadata.has(`cloud-guest-quiz:${seed.payload.sessionId}`) ||
    isOutdatedFactQuestion(seed.payload.question)
  )
    return false;
  const question = session.data.questions.find(
    (item) => item.id === seed.payload.question.id,
  );
  return Boolean(
    question &&
    encodeStoredValue(question) === encodeStoredValue(seed.payload.question) &&
    session.data.results.some(
      (result) => result.questionId === question.id && !result.isCorrect,
    ),
  );
}

function derive(
  seeds: Seed[],
  rows: ReviewMetadata[],
  sessions: Map<string, Session>,
  metadata: Map<string, unknown>,
  now: number,
): ReviewItem[] {
  const concepts = new Map<string, Seed>();
  for (const seed of seeds) {
    if (!eligible(seed, sessions, metadata) || seed.payload.completedAt > now)
      continue;
    const key = conceptId(seed.payload.question),
      previous = concepts.get(key);
    if (
      !previous ||
      seed.payload.completedAt > previous.payload.completedAt ||
      (seed.payload.completedAt === previous.payload.completedAt &&
        seed.id < previous.id)
    )
      concepts.set(key, seed);
  }
  return [...concepts.entries()]
    .map(([concept, seed]) => {
      let revision = "",
        dueAt = seed.payload.completedAt + REVIEW_DAY,
        attempts = 0,
        recalledLater = false,
        interval = REVIEW_DAY;
      const receipts = rows
        .filter(
          (row): row is z.infer<typeof attemptSchema> =>
            row.kind === "learning-review-attempt" &&
            row.payload.seedId === seed.id,
        )
        .sort(
          (a, b) =>
            a.payload.answeredAt - b.payload.answeredAt ||
            a.id.localeCompare(b.id),
        );
      // A receipt may be later than now after a device clock correction. The
      // chain is still valid; the item simply is not due yet.
      for (const row of receipts) {
        if (row.payload.previous !== revision || row.payload.answeredAt < dueAt)
          throw new Error("Conflicting review schedule; history retained");
        const correct =
          row.payload.answer === seed.payload.question.correctAnswer;
        interval = correct
          ? Math.min(interval * 3, 30 * REVIEW_DAY)
          : REVIEW_DAY;
        dueAt = row.payload.answeredAt + interval;
        recalledLater = correct;
        attempts++;
        revision = row.id;
      }
      return {
        id: seed.id,
        concept,
        question: seed.payload.question,
        completedAt: seed.payload.completedAt,
        dueAt,
        revision,
        attempts,
        recalledLater,
      };
    })
    .sort((a, b) => a.dueAt - b.dueAt || a.id.localeCompare(b.id));
}

async function readWithin(
  tx: IDBPTransaction<ProgressDatabase, ["metadata", "sessions"], "readwrite">,
  now: number,
  backfill: boolean,
) {
  const raw = await tx.objectStore("metadata").getAll();
  const metadata = new Map(raw.map((row) => [row.id, row]));
  const rows = raw.flatMap((row) => {
    const parsed = parseReviewMetadata(row);
    return parsed ? [parsed] : [];
  });
  const sessions = new Map(
    (await tx.objectStore("sessions").getAll()).flatMap((row) => {
      const parsed = sessionSchema.safeParse(row);
      return parsed.success ? [[parsed.data.id, parsed.data] as const] : [];
    }),
  );
  if (backfill)
    for (const row of raw.filter((row) => row.kind === "quiz-journal")) {
      let state: QuizState;
      try {
        state = parseQuizJournal(row.payload).state;
      } catch {
        continue;
      }
      const completed = completedSession(state),
        stored = sessions.get(state.sessionId);
      if (
        !completed ||
        !stored ||
        encodeStoredValue(stored) !==
          encodeStoredValue(
            sessionSchema.parse({
              schemaVersion: 1,
              id: completed.id,
              data: completed,
            }),
          )
      )
        continue;
      for (const seed of reviewSeeds(state))
        if (!metadata.has(seed.id) && eligible(seed, sessions, metadata)) {
          await tx.objectStore("metadata").add(seed);
          metadata.set(seed.id, seed);
          rows.push(seed);
        }
    }
  assertReviewHistory(rows);
  return derive(
    rows.filter((row): row is Seed => row.kind === "learning-review-seed"),
    rows,
    sessions,
    metadata,
    now,
  );
}

export async function loadReviewQueue(
  db: ProgressConnection,
  now = Date.now(),
) {
  const tx = db.transaction(["metadata", "sessions"], "readwrite");
  void tx.done.catch(() => {});
  try {
    const items = await readWithin(tx, now, true);
    await tx.done;
    return items;
  } catch (error) {
    try {
      tx.abort();
    } catch {}
    throw error;
  }
}
export async function readDeviceReview(now = Date.now()) {
  const db = await openProgressDatabase();
  try {
    return await loadReviewQueue(db, now);
  } finally {
    db.close();
  }
}

/** An immutable receipt and optimistic revision stop two tabs advancing one item. */
export async function recordReview(
  db: ProgressConnection,
  input: { id: string; revision: string; answer: string; requestId: string },
  now = Date.now(),
) {
  z.uuid().parse(input.requestId);
  const row = attemptSchema.parse({
    id: `learning-review-attempt:${input.requestId}`,
    schemaVersion: 1,
    kind: "learning-review-attempt",
    payload: {
      seedId: input.id,
      previous: input.revision,
      answer: input.answer,
      answeredAt: now,
    },
  });
  const tx = db.transaction(["metadata", "sessions"], "readwrite");
  void tx.done.catch(() => {});
  try {
    const existing = await tx.objectStore("metadata").get(row.id);
    const items = await readWithin(tx, now, false),
      item = items.find((item) => item.id === input.id);
    if (!item)
      throw new Error(
        "This device review is no longer available. Refresh your learning.",
      );
    if (existing) {
      const saved = attemptSchema.parse(existing);
      if (
        saved.payload.seedId !== input.id ||
        saved.payload.previous !== input.revision ||
        saved.payload.answer !== input.answer
      )
        throw new Error("Review receipt conflict");
      await tx.done;
      return {
        correct: saved.payload.answer === item.question.correctAnswer,
        item,
      };
    }
    if (item.revision !== input.revision || item.dueAt > now)
      throw new Error(
        "This review changed in another tab or is not due. Refresh before answering.",
      );
    if (item.question.choices && !item.question.choices.includes(input.answer))
      throw new Error("Choose one of the available answers");
    await tx.objectStore("metadata").add(row);
    const updated = (await readWithin(tx, now, false)).find(
      (value) => value.id === item.id,
    )!;
    await tx.done;
    return {
      correct: input.answer === item.question.correctAnswer,
      item: updated,
    };
  } catch (error) {
    try {
      tx.abort();
    } catch {}
    throw error;
  }
}

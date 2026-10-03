import type { ProgressConnection } from "@/lib/storage/database";
import {
  sessionSchema,
  statsSchema,
  outboxSchema,
  type Stats,
  type Session,
} from "@/lib/storage/schemas";
import { completedSession } from "./quiz-reducer";
import { parseQuizJournal, type QuizJournal } from "./journal";
import { encodeStoredValue } from "@/lib/storage/checksum";

export class QuizConflictError extends Error {
  override name = "QuizConflictError";
}
const emptyMode = () => ({
  gamesPlayed: 0,
  totalScore: 0,
  averageScore: 0,
  bestScore: 0,
  bestStreak: 0,
});
function addStats(previous: Stats | undefined, session: Session): Stats {
  const data = previous?.data ?? {
    version: 1 as const,
    totalGames: 0,
    totalScore: 0,
    averageScore: 0,
    bestScore: 0,
    bestStreak: 0,
    gamesByMode: {
      "find-country": emptyMode(),
      "capital-match": emptyMode(),
      "flag-id": emptyMode(),
      "facts-guess": emptyMode(),
      "explore-learn": emptyMode(),
    },
    lastUpdated: session.data.endTime!,
  };
  const mode = session.data.configuration.mode;
  const old = data.gamesByMode[mode];
  const total = data.totalScore + session.data.finalScore;
  const modeTotal = old.totalScore + session.data.finalScore;
  return statsSchema.parse({
    schemaVersion: 1,
    id: "user_stats_v1",
    data: {
      ...data,
      totalGames: data.totalGames + 1,
      totalScore: total,
      averageScore: total / (data.totalGames + 1),
      bestScore: Math.max(data.bestScore, session.data.finalScore),
      bestStreak: Math.max(data.bestStreak, session.data.bestStreak),
      gamesByMode: {
        ...data.gamesByMode,
        [mode]: {
          gamesPlayed: old.gamesPlayed + 1,
          totalScore: modeTotal,
          averageScore: modeTotal / (old.gamesPlayed + 1),
          bestScore: Math.max(old.bestScore, session.data.finalScore),
          bestStreak: Math.max(old.bestStreak, session.data.bestStreak),
        },
      },
      lastUpdated: session.data.endTime,
    },
  });
}
export function createQuizRepository(db: ProgressConnection) {
  return {
    async load() {
      const [metadata, rawSessions, rawStats] = await Promise.all([
        db.getAll("metadata"),
        db.getAll("sessions"),
        db.get("stats", "user_stats_v1"),
      ]);
      const journals: QuizJournal[] = [];
      let invalid = false;
      for (const item of metadata.filter(
        (item) => item.kind === "quiz-journal",
      )) {
        try {
          if (item.schemaVersion !== 1)
            throw new Error("Unsupported quiz journal version");
          const journal = parseQuizJournal(item.payload);
          if (item.id !== `quiz:${journal.state.sessionId}`)
            throw new Error("Identity mismatch");
          journals.push(journal);
        } catch {
          invalid = true;
        }
      }
      journals.sort((a, b) => b.state.lastEventAt - a.state.lastEventAt);
      const history = rawSessions
        .flatMap((raw) => {
          const parsed = sessionSchema.safeParse(raw);
          return parsed.success && parsed.data.data.completed
            ? [parsed.data]
            : [];
        })
        .sort(
          (a, b) =>
            Date.parse(b.data.endTime ?? b.data.startTime) -
            Date.parse(a.data.endTime ?? a.data.startTime),
        )
        .slice(0, 10);
      return {
        journals,
        history,
        stats: rawStats === undefined ? null : statsSchema.parse(rawStats),
        invalid,
      };
    },
    async save(input: QuizJournal, expectedRevision: number) {
      const journal = parseQuizJournal(input);
      const tx = db.transaction(
        ["metadata", "sessions", "stats", "outbox"],
        "readwrite",
      );
      void tx.done.catch(() => {});
      try {
        const key = `quiz:${journal.state.sessionId}`;
        const current = await tx.objectStore("metadata").get(key);
        if (
          current &&
          (current.schemaVersion !== 1 || current.kind !== "quiz-journal")
        )
          throw new Error("Unsupported quiz checkpoint; retained");
        const old = current ? parseQuizJournal(current.payload) : null;
        if (
          (old?.revision ?? 0) !== expectedRevision ||
          journal.revision !== expectedRevision + 1
        )
          throw new QuizConflictError(
            "This quiz changed in another tab. Your in-tab answers were kept.",
          );
        const payload = completedSession(journal.state);
        if (
          old &&
          (encodeStoredValue(old.state.configuration) !==
            encodeStoredValue(journal.state.configuration) ||
            encodeStoredValue(old.state.questions) !==
              encodeStoredValue(journal.state.questions) ||
            journal.state.index < old.state.index ||
            encodeStoredValue(old.state.results) !==
              encodeStoredValue(
                journal.state.results.slice(0, old.state.results.length),
              ) ||
            (["completed", "stopped"].includes(old.state.status) &&
              encodeStoredValue(old.state) !==
                encodeStoredValue(journal.state)))
        )
          throw new QuizConflictError(
            "This saved quiz cannot be overwritten by older answers. Your in-tab answers were kept.",
          );
        const existing = payload
          ? await tx.objectStore("sessions").get(payload.id)
          : undefined;
        if (
          existing &&
          payload &&
          encodeStoredValue(existing.data) !==
            encodeStoredValue(
              sessionSchema.parse({
                schemaVersion: 1,
                id: payload.id,
                data: payload,
              }).data,
            )
        )
          throw new QuizConflictError(
            "A different completed quiz already has this identity; both records were kept.",
          );
        if (payload && !existing) {
          const session = sessionSchema.parse({
            schemaVersion: 1,
            id: payload.id,
            data: payload,
          });
          await tx.objectStore("sessions").add(session);
          if (!journal.state.configuration.practice) {
            const raw = await tx.objectStore("stats").get("user_stats_v1");
            await tx
              .objectStore("stats")
              .put(
                addStats(
                  raw === undefined ? undefined : statsSchema.parse(raw),
                  session,
                ),
              );
          }
          const id = `quiz:${session.id}:completed`;
          await tx.objectStore("outbox").add(
            outboxSchema.parse({
              schemaVersion: 1,
              id,
              entity: "session",
              entityId: session.id,
              operation: "upsert",
              localVersion: 1,
              createdAt: payload.endTime,
              attempts: 0,
              lastError: null,
              nextAttemptAt: null,
              idempotencyKey: `anonymous:${id}`,
              payload: session,
            }),
          );
        }
        await tx.objectStore("metadata").put({
          id: key,
          schemaVersion: 1,
          kind: "quiz-journal",
          payload: journal,
        });
        await tx.done;
        return journal;
      } catch (error) {
        try {
          tx.abort();
        } catch {}
        throw error;
      }
    },
  };
}
export type QuizRepository = ReturnType<typeof createQuizRepository>;

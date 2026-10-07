import "server-only";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { getAuthConfiguration } from "../auth/config";
import type { QuizMode } from "../quiz/contracts";
import {
  createRankedQuizQuestions,
  rankedQuizDate,
  rankedQuizRunSchema,
  type RankedQuizCommit,
  type RankedQuizRun,
} from "./quiz-acceptance";

const commitReplySchema = z.discriminatedUnion("status", [
  z.strictObject({ status: z.literal("ready"), run: rankedQuizRunSchema }),
  z.strictObject({
    status: z.enum(["missing", "conflict", "expired", "complete", "invalid"]),
  }),
]);
export type RankedQuizCommitReply = z.infer<typeof commitReplySchema>;
export type RankedQuizStore = {
  issue(ownerId: string, mode: QuizMode): Promise<RankedQuizRun>;
  read(ownerId: string, runId: string): Promise<RankedQuizRun | null>;
  commit(input: RankedQuizCommit): Promise<RankedQuizCommitReply>;
};

export function createRankedQuizStore(): RankedQuizStore | null {
  if (process.env.GLOBEPLAY_RANKED_QUIZ_ENABLED !== "true") return null;
  const config = getAuthConfiguration();
  const secret = process.env.SUPABASE_SECRET_KEY?.trim();
  if (!config || !secret || !/^sb_secret_[A-Za-z0-9_-]+$/.test(secret))
    return null;
  const client = createClient(config.url, secret, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
  const rpc = async (name: string, args: Record<string, unknown>) => {
    const { data, error } = await client.rpc(name, args);
    if (error) throw new Error("Competitive quiz store unavailable");
    return data as unknown;
  };
  return {
    async issue(ownerId, mode) {
      return rankedQuizRunSchema.parse(
        await rpc("globeplay_issue_quiz", {
          p_owner: ownerId,
          p_mode: mode,
          p_date: rankedQuizDate(),
          p_questions: createRankedQuizQuestions(mode),
        }),
      );
    },
    async read(ownerId, runId) {
      const value = await rpc("globeplay_read_quiz", {
        p_owner: ownerId,
        p_run: runId,
      });
      return value === null ? null : rankedQuizRunSchema.parse(value);
    },
    async commit(input) {
      return commitReplySchema.parse(
        await rpc("globeplay_commit_quiz", {
          p_owner: input.ownerId,
          p_run: input.runId,
          p_revision: input.expectedRevision,
          p_request: input.requestId,
          p_fingerprint: input.fingerprint,
          p_action: input.action,
        }),
      );
    },
  };
}

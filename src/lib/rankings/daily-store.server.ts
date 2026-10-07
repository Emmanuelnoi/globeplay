import "server-only";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { getAuthConfiguration } from "../auth/config";
import { utcDailyDate } from "../daily/contracts";
import {
  dailyRunSchema,
  initialRankedDailyCheckpoint,
  type DailyRun,
  type DailyRunCommit,
} from "./daily-acceptance";

const commitReplySchema = z.discriminatedUnion("status", [
  z.strictObject({ status: z.literal("ready"), run: dailyRunSchema }),
  z.strictObject({
    status: z.enum(["missing", "conflict", "expired", "complete"]),
  }),
]);
export type DailyCommitReply = z.infer<typeof commitReplySchema>;
export type DailyAcceptanceStore = {
  issue(ownerId: string): Promise<DailyRun>;
  read(ownerId: string, runId: string): Promise<DailyRun | null>;
  commit(input: DailyRunCommit): Promise<DailyCommitReply>;
};

/** Disabled by default. Only the Route Handler imports this module; the secret
 * client has no persisted session and never adopts a browser bearer token.
 */
export function createDailyAcceptanceStore(): DailyAcceptanceStore | null {
  if (process.env.GLOBEPLAY_RANKED_DAILY_ENABLED !== "true") return null;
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
    if (error) throw new Error("Competitive Daily store unavailable");
    return data as unknown;
  };
  return {
    async issue(ownerId) {
      const date = utcDailyDate(new Date());
      return dailyRunSchema.parse(
        await rpc("globeplay_issue_daily", {
          p_owner: ownerId,
          p_date: date,
          p_checkpoint: initialRankedDailyCheckpoint(ownerId, date),
        }),
      );
    },
    async read(ownerId, runId) {
      const value = await rpc("globeplay_read_daily", {
        p_owner: ownerId,
        p_run: runId,
      });
      return value === null ? null : dailyRunSchema.parse(value);
    },
    async commit(input) {
      return commitReplySchema.parse(
        await rpc("globeplay_commit_daily", {
          p_owner: input.ownerId,
          p_run: input.runId,
          p_revision: input.expectedRevision,
          p_request: input.requestId,
          p_fingerprint: input.fingerprint,
          p_checkpoint: input.checkpoint,
          p_score: input.acceptance?.score ?? null,
          p_correct: input.acceptance?.correctAnswers ?? null,
        }),
      );
    },
  };
}

import "server-only";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { getAuthConfiguration } from "../auth/config";
import {
  rankingQuerySchema,
  rankingSnapshotSchema,
  type RankingQuery,
  type RankingSnapshot,
} from "./contracts";

const capabilitySchema = z.strictObject({
  daily: z.boolean(),
  quiz: z.boolean(),
  rankings: z.boolean(),
});
type SecretClient = ReturnType<typeof createClient>;

function createSecretClient(): SecretClient | null {
  const config = getAuthConfiguration();
  const secret = process.env.SUPABASE_SECRET_KEY?.trim();
  if (!config || !secret || !/^sb_secret_[A-Za-z0-9_-]+$/.test(secret))
    return null;
  return createClient(config.url, secret, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}

export function configuredCompetitiveFlags() {
  return {
    daily: process.env.GLOBEPLAY_RANKED_DAILY_ENABLED === "true",
    quiz: process.env.GLOBEPLAY_RANKED_QUIZ_ENABLED === "true",
    rankings: process.env.GLOBEPLAY_RANKINGS_ENABLED === "true",
  };
}

export async function probeCompetitiveCapabilities() {
  const configured = configuredCompetitiveFlags();
  if (!configured.daily && !configured.quiz && !configured.rankings)
    return { daily: false, quiz: false, rankings: false };
  try {
    const client = createSecretClient();
    if (!client) return { daily: false, quiz: false, rankings: false };
    const { data, error } = await client.rpc("globeplay_competitive_status");
    if (error) return { daily: false, quiz: false, rankings: false };
    const deployed = capabilitySchema.safeParse(data);
    if (!deployed.success)
      return { daily: false, quiz: false, rankings: false };
    return {
      daily: configured.daily && deployed.data.daily,
      quiz: configured.quiz && deployed.data.quiz,
      rankings: configured.rankings && deployed.data.rankings,
    };
  } catch {
    return { daily: false, quiz: false, rankings: false };
  }
}

export type RankingsStore = {
  read(query: RankingQuery, ownerId: string | null): Promise<RankingSnapshot>;
};

export function createRankingsStore(): RankingsStore | null {
  if (process.env.GLOBEPLAY_RANKINGS_ENABLED !== "true") return null;
  const client = createSecretClient();
  if (!client) return null;
  return {
    async read(rawQuery, ownerId) {
      const query = rankingQuerySchema.parse(rawQuery);
      const { data, error } = await client.rpc(
        "globeplay_read_rankings" as never,
        {
          p_mode: query.mode,
          p_period: query.period,
          p_date: query.date,
          p_content_version: query.contentVersion,
          p_generator_version: query.generatorVersion,
          p_scoring_version: query.scoringVersion,
          p_limit: query.limit,
          p_owner: ownerId,
        } as never,
      );
      if (error) throw new Error("Rankings store unavailable");
      return rankingSnapshotSchema.parse(data);
    },
  };
}

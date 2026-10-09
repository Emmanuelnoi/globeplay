import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { SharedDatabase } from "./shared-database-contract";
import {
  readSharedDiscovery,
  readSharedProfile,
  readSharedQuiz,
  type SharedQuizSummary,
} from "./shared-records";
import { mergeDiscoveries } from "./merge";
import type { Discovery } from "@/lib/storage/schemas";
import { encodeStoredValue } from "@/lib/storage/checksum";

/** Legacy audit/compatibility reader only; production progress uses the modern model. */
export function createSharedProgressReader(
  client: SupabaseClient<SharedDatabase>,
  ownerId: string,
) {
  z.uuid().parse(ownerId);
  async function verifyOwner() {
    try {
      const { data, error } = await client.auth.getUser();
      if (!error && data.user?.id === ownerId) return;
    } catch {
      /* Provider details never escape this boundary. */
    }
    throw new Error("Account changed or unavailable; shared progress ignored");
  }
  return {
    async quizPage(after?: string) {
      if (after) z.uuid().parse(after);
      await verifyOwner();
      let query = client
        .from("quiz_sessions")
        .select("*")
        .eq("user_id", ownerId)
        .order("id", { ascending: true })
        .limit(100);
      if (after) query = query.gt("id", after);
      const result = await query;
      if (result.error)
        throw new Error(
          "Shared quiz history unavailable; local progress retained",
        );
      const rows = result.data ?? [];
      const quizzes = rows.map((row) => readSharedQuiz(row, ownerId));
      await verifyOwner();
      return { quizzes, next: rows.length === 100 ? quizzes.at(-1)!.id : null };
    },
    async discoveryPage(after?: string) {
      if (after) z.uuid().parse(after);
      await verifyOwner();
      let query = client
        .from("country_discoveries")
        .select("*")
        .eq("user_id", ownerId)
        .order("id", { ascending: true })
        .limit(100);
      if (after) query = query.gt("id", after);
      const result = await query;
      if (result.error)
        throw new Error(
          "Shared discoveries unavailable; local progress retained",
        );
      const rows = result.data ?? [];
      const discoveries = rows.map((row) => readSharedDiscovery(row, ownerId));
      await verifyOwner();
      return {
        discoveries,
        next: rows.length === 100 ? rows.at(-1)!.id : null,
      };
    },
    async profile() {
      await verifyOwner();
      const result = await client
        .from("profiles")
        .select("id,display_name,avatar_url")
        .eq("id", ownerId)
        .maybeSingle();
      if (result.error) throw new Error("Shared profile unavailable");
      const profile = result.data
        ? readSharedProfile(result.data, ownerId)
        : null;
      await verifyOwner();
      return profile;
    },
  };
}

/** Account summary stays separate from device totals until ID-based reconciliation. */
export function deriveSharedProgress(
  quizzes: SharedQuizSummary[],
  discoveries: Discovery[],
) {
  const uniqueQuizzes = new Map<string, SharedQuizSummary>();
  for (const quiz of quizzes) {
    const existing = uniqueQuizzes.get(quiz.id);
    if (existing && encodeStoredValue(existing) !== encodeStoredValue(quiz))
      throw new Error(
        "Conflicting shared quiz identity; source records retained",
      );
    uniqueQuizzes.set(quiz.id, quiz);
  }
  const completed = [...uniqueQuizzes.values()].filter(
    (quiz) => quiz.completed,
  );
  const countries = new Map<string, Discovery>();
  for (const discovery of discoveries) {
    const existing = countries.get(discovery.id);
    countries.set(
      discovery.id,
      existing ? mergeDiscoveries(existing, discovery) : discovery,
    );
  }
  return {
    completedQuizzes: completed.length,
    totalScore: completed.reduce((total, quiz) => total + quiz.score, 0),
    bestScore: completed.reduce((best, quiz) => Math.max(best, quiz.score), 0),
    bestStreak: completed.reduce(
      (best, quiz) => Math.max(best, quiz.bestStreak),
      0,
    ),
    countryCount: countries.size,
    // Legacy rows do not say whether a quiz was practice. Do not claim exclusion.
    practiceClassificationAvailable: false,
  };
}

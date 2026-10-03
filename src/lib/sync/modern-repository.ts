import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { discoveryMethodSchema, timestampSchema } from "@/lib/storage/schemas";
import { getCountryById } from "@/lib/countries/country-catalog";
import {
  completedCloudSessionSchema,
  readModernDiscovery,
  readModernQuiz,
} from "./modern-records";

/** Runtime-validated modern contract; generate hosted DB types after approved deployment. */
export function createModernProgressRepository(
  client: SupabaseClient,
  ownerId: string,
) {
  z.uuid().parse(ownerId);
  async function verifyOwner() {
    const { data, error } = await client.auth.getUser();
    if (error || data.user?.id !== ownerId)
      throw new Error("Account changed; progress retained locally");
    return data.user;
  }
  async function page(
    table: "globeplay_quizzes" | "globeplay_discoveries",
    key: string,
    after?: string,
  ) {
    if (after)
      (key === "quiz_id" ? z.uuid() : z.string().regex(/^[A-Z]{3}$/)).parse(
        after,
      );
    await verifyOwner();
    let query = client
      .from(table)
      .select("*")
      .eq("owner_id", ownerId)
      .order(key, { ascending: true })
      .limit(100);
    if (after) query = query.gt(key, after);
    const { data, error } = await query;
    if (error)
      throw new Error("Modern progress unavailable; no legacy fallback");
    await verifyOwner();
    return data ?? [];
  }
  async function acknowledge(
    name: string,
    args: Record<string, unknown>,
    key: string,
  ) {
    await verifyOwner();
    const { data, error } = await client.rpc(name, args);
    if (error)
      throw new Error("Progress delivery failed; keep pending operation");
    await verifyOwner();
    const receipt = z
      .object({ ownerId: z.uuid(), deliveryKey: z.string() })
      .parse(data);
    if (receipt.ownerId !== ownerId || receipt.deliveryKey !== key)
      throw new Error("Unexpected delivery acknowledgement");
    return receipt;
  }
  return {
    async quizPage(after?: string) {
      const rows = await page("globeplay_quizzes", "quiz_id", after);
      const quizzes = rows.map((row) => readModernQuiz(row, ownerId));
      return { quizzes, next: rows.length === 100 ? quizzes.at(-1)!.id : null };
    },
    async discoveryPage(after?: string) {
      const rows = await page("globeplay_discoveries", "country_id", after);
      const discoveries = rows.map((row) => readModernDiscovery(row, ownerId));
      return {
        discoveries,
        next: rows.length === 100 ? discoveries.at(-1)!.countryId : null,
      };
    },
    async profile() {
      const user = await verifyOwner();
      return {
        id: user.id,
        displayName:
          typeof user.user_metadata?.display_name === "string"
            ? user.user_metadata.display_name
            : null,
      };
    },
    async saveQuiz(
      raw: unknown,
      deliveryKey: string,
      contentVersion: string,
      scoringVersion: string,
    ) {
      const session = completedCloudSessionSchema.parse(raw);
      z.string().min(1).max(512).parse(deliveryKey);
      for (const value of [contentVersion, scoringVersion])
        z.string().min(1).max(100).parse(value);
      return acknowledge(
        "globeplay_save_quiz",
        {
          p_key: deliveryKey,
          p_session: session,
          p_content_version: contentVersion,
          p_scoring_version: scoringVersion,
        },
        deliveryKey,
      );
    },
    async recordDiscovery(raw: unknown) {
      const event = z
        .object({
          eventId: z.uuid(),
          countryId: z.string().refine((id) => Boolean(getCountryById(id))),
          source: discoveryMethodSchema,
          occurredAt: timestampSchema,
        })
        .strict()
        .parse(raw);
      return acknowledge(
        "globeplay_record_discovery",
        {
          p_event_id: event.eventId,
          p_country_id: event.countryId,
          p_source: event.source,
          p_occurred_at: event.occurredAt,
        },
        `discovery:${event.eventId}`,
      );
    },
  };
}

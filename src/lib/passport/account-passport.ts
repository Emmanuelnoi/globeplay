import { deriveDevicePassport } from "./device-passport";
import { evaluateAchievements } from "@/lib/achievements/engine";
import type { CloudSnapshot } from "@/lib/sync/account-store";
import type { Discovery } from "@/lib/storage/schemas";

/** Unknown legacy practice/questions never contribute to modern mastery. */
export function deriveAccountPassport(
  snapshot: CloudSnapshot,
  ownerId: string,
) {
  if (snapshot.ownerId !== ownerId)
    throw new Error("Passport account mismatch");
  const native = snapshot.quizzes.flatMap((q) =>
    q.source === "native" ? [q.session] : [],
  );
  const discoveries: Discovery[] = snapshot.discoveries.map((d) => ({
    schemaVersion: 1,
    id: d.countryId,
    data: {
      countryId: d.countryId,
      countryName: d.countryName,
      discoveryMethod: "migration",
      firstDiscoveredAt: d.firstDiscoveredAt,
      lastInteractedAt: d.lastInteractedAt,
      interactionCount: d.interactionCount,
    },
  }));
  const passport = deriveDevicePassport(
    native,
    discoveries,
    evaluateAchievements(native, discoveries),
  );
  const imported = snapshot.quizzes.filter((q) => q.source === "legacy");
  return {
    ...passport,
    refreshedAt: snapshot.fetchedAt,
    importedQuizzes: imported.length,
    importedScore: imported.reduce(
      (n, q) => n + (q.source === "legacy" ? q.summary.score : 0),
      0,
    ),
    practiceQuizzes: native.filter(
      (q) => q.data.configuration.practice === true,
    ).length,
  };
}

import {
  acceptedResultSchema,
  rankingQuerySchema,
  type AcceptedResult,
  type RankingQuery,
  type RankingRow,
  type RankingSnapshot,
} from "./contracts";
import { rankingPeriod } from "./period";

function comparePerformance(a: AcceptedResult, b: AcceptedResult) {
  return (
    b.score - a.score ||
    b.correctAnswers - a.correctAnswers ||
    a.serverDurationMilliseconds - b.serverDurationMilliseconds
  );
}
function lexical(a: string, b: string) {
  return a < b ? -1 : a > b ? 1 : 0;
}

/** Deterministic read-model calculation for trusted server-store rows only.
 * This is not an ingestion endpoint or a verification boundary. Local/imported
 * summaries must never be its data source; checkpoint 2 will implement issuance,
 * answer recomputation and a protected database acceptance transaction.
 */
export function rankAcceptedResults(
  trustedRows: readonly AcceptedResult[],
  rawQuery: RankingQuery,
  verifiedOwnerId: string | null = null,
): RankingSnapshot {
  const query = rankingQuerySchema.parse(rawQuery);
  const bounds = rankingPeriod(query.date, query.period);
  const byOwner = new Map<string, AcceptedResult>();
  for (const raw of trustedRows) {
    const row = acceptedResultSchema.parse(raw);
    if (
      row.mode !== query.mode ||
      row.contentVersion !== query.contentVersion ||
      row.generatorVersion !== query.generatorVersion ||
      row.scoringVersion !== query.scoringVersion ||
      row.playedOn > query.date ||
      (bounds && (row.playedOn < bounds.start || row.playedOn >= bounds.end))
    )
      continue;
    const existing = byOwner.get(row.ownerId);
    if (
      !existing ||
      comparePerformance(row, existing) < 0 ||
      (comparePerformance(row, existing) === 0 &&
        lexical(row.id, existing.id) < 0)
    )
      byOwner.set(row.ownerId, row);
  }
  const ordered = [...byOwner.values()].sort(
    (a, b) => comparePerformance(a, b) || lexical(a.ownerId, b.ownerId),
  );
  const rows: RankingRow[] = [];
  let rank = 0;
  for (const [index, row] of ordered.entries()) {
    if (!index || comparePerformance(row, ordered[index - 1]) !== 0)
      rank = index + 1;
    rows.push({
      rank,
      displayName: row.displayName,
      score: row.score,
      correctAnswers: row.correctAnswers,
      totalQuestions: row.totalQuestions,
      durationMilliseconds: row.serverDurationMilliseconds,
      isOwn: verifiedOwnerId !== null && row.ownerId === verifiedOwnerId,
    });
  }
  return {
    query,
    rows: rows.slice(0, query.limit),
    ownRank: rows.find((row) => row.isOwn) ?? null,
    participants: rows.length,
  };
}

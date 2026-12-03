import type { Expedition } from "./contracts";

/** Release checks supplement the backward-compatible v1 parser; no claim of human approval. */
export function releaseContentIssues(pack: Expedition): string[] {
  const issues: string[] = [];
  if (pack.review.status !== "reviewed" || !pack.review.reviewedOn)
    issues.push("Editorial review is incomplete");
  if (
    !pack.review.reviewerRole ||
    !pack.review.evidence ||
    !pack.review.contentDigest ||
    pack.review.contentVersion !== pack.contentVersion
  )
    issues.push(
      "Editorial review must name its role, evidence and exact content revision",
    );
  if (
    pack.review.evidence &&
    !/^docs\/[a-zA-Z0-9/_-]+\.md$/.test(pack.review.evidence)
  )
    issues.push(
      "Editorial evidence must reference a repository docs Markdown record",
    );
  if (!pack.stamp.description || !pack.stamp.mark)
    issues.push("Stamp needs an accessible description and geometric mark");
  for (const source of pack.sources) {
    if (!source.publisher || !source.publishedOn)
      issues.push(`Source ${source.id} needs publisher and date status`);
    if (
      source.publishedOn &&
      source.publishedOn !== "undated" &&
      source.publishedOn > source.accessedOn
    )
      issues.push(`Source ${source.id} publication is after access date`);
  }
  for (const [index, stop] of pack.stops.entries()) {
    if (!stop.locationLabel || !stop.routeDescription)
      issues.push(`Stop ${stop.id} needs non-canvas location and route text`);
    if (stop.story.trim().split(/\s+/).length > 90)
      issues.push(`Stop ${stop.id} story exceeds 90 words`);
    if (index > 0 && stop.routeFromStopId !== pack.stops[index - 1].id)
      issues.push(`Stop ${stop.id} needs its prior route leg`);
    if (
      stop.task.points !== 100 ||
      stop.task.hints.some((hint) => hint.cost !== 20)
    )
      issues.push(`Stop ${stop.id} violates scoring version 1`);
    if (stop.task.type === "compare-insight" && !stop.task.measurements)
      issues.push(`Stop ${stop.id} needs sourced comparison measurements`);
  }
  return issues;
}

export function catalogDependencyIssues(
  packs: readonly Expedition[],
): string[] {
  const byId = new Map(packs.map((pack) => [pack.id, pack]));
  const issues = new Set<string>();
  if (byId.size !== packs.length) issues.add("Duplicate catalog pack ID");
  const visit = (id: string, path: Set<string>) => {
    if (path.has(id)) {
      issues.add(`Prerequisite cycle at ${id}`);
      return;
    }
    const pack = byId.get(id);
    if (!pack) {
      issues.add(`Missing prerequisite ${id}`);
      return;
    }
    const next = new Set(path).add(id);
    for (const prerequisite of pack.prerequisiteIds) visit(prerequisite, next);
  };
  for (const pack of packs) visit(pack.id, new Set());
  return [...issues];
}

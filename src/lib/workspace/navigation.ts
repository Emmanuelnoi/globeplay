import type { WorkspaceMode } from "@/stores/workspace-store";

export type LearningIntent =
  | { kind: "learning" }
  | { kind: "quiz"; view?: "review" | "due" }
  | { kind: "expedition"; id: string }
  | { kind: "explore" };

/** Build URLs without replacing unrelated comparison or accessibility preferences. */
export function learningDestination(
  current: URL,
  intent: Exclude<LearningIntent, { kind: "learning" }>,
): { url: URL; mode: WorkspaceMode } {
  const url = new URL(current);
  for (const key of ["daily", "ranked", "expedition", "quizView", "game"])
    url.searchParams.delete(key);
  const mode = intent.kind === "expedition" ? "expeditions" : intent.kind;
  if (mode === "explore") url.searchParams.delete("mode");
  else url.searchParams.set("mode", mode);
  if (intent.kind === "expedition")
    url.searchParams.set("expedition", intent.id);
  if (intent.kind === "quiz" && intent.view)
    url.searchParams.set("quizView", intent.view);
  return { url, mode };
}

import { getCountryById } from "@/lib/countries/country-catalog";
import {
  borderGraph,
  borderPuzzles,
  contentVersion,
  mysteries,
} from "./content";

export interface MysterySession {
  version: 1;
  contentVersion: string;
  index: number;
  clues: number;
  attempts: { countryId: string; clues: number }[];
  phase: "answering" | "reveal" | "complete";
}
export interface BorderSession {
  version: 1;
  contentVersion: string;
  puzzleId: string;
  path: string[];
  hintUsed: boolean;
}
export function newMystery(): MysterySession {
  return {
    version: 1,
    contentVersion,
    index: 0,
    clues: 1,
    attempts: [],
    phase: "answering",
  };
}
export function mysteryHint(state: MysterySession): MysterySession {
  return state.phase === "answering" && state.clues < 3
    ? { ...state, clues: state.clues + 1 }
    : state;
}
export function mysteryGuess(
  state: MysterySession,
  countryId: string,
): MysterySession {
  if (state.phase !== "answering" || !getCountryById(countryId)) return state;
  return {
    ...state,
    phase: "reveal",
    attempts: [...state.attempts, { countryId, clues: state.clues }],
  };
}
export function mysteryNext(state: MysterySession): MysterySession {
  if (state.phase !== "reveal") return state;
  return state.index === mysteries.length - 1
    ? { ...state, phase: "complete" }
    : { ...state, index: state.index + 1, clues: 1, phase: "answering" };
}
export function mysteryScore(state: MysterySession): number {
  return state.attempts.reduce(
    (sum, attempt, index) =>
      sum +
      (attempt.countryId === mysteries[index]?.countryId
        ? [100, 70, 40][attempt.clues - 1]
        : 0),
    0,
  );
}
export function newBorder(puzzleId: string): BorderSession {
  const puzzle = borderPuzzles.find((item) => item.id === puzzleId);
  if (!puzzle) throw new Error("Unknown border puzzle");
  return {
    version: 1,
    contentVersion,
    puzzleId,
    path: [puzzle.start],
    hintUsed: false,
  };
}
export function borderComplete(state: BorderSession): boolean {
  return (
    state.path.at(-1) ===
    borderPuzzles.find((p) => p.id === state.puzzleId)?.goal
  );
}
export function borderMove(
  state: BorderSession,
  countryId: string,
): { state: BorderSession; message: string } {
  if (borderComplete(state))
    return {
      state,
      message: "Route complete. Choose another puzzle or restart.",
    };
  if (!Object.hasOwn(borderGraph, countryId))
    return {
      state,
      message: "That country is outside this puzzle's seven-country board.",
    };
  const current = state.path.at(-1)!;
  if (!borderGraph[current].includes(countryId))
    return {
      state,
      message: `${getCountryById(current)?.name} and ${getCountryById(countryId)?.name} do not share a land border.`,
    };
  if (state.path.includes(countryId))
    return {
      state,
      message:
        "That country is already in your route. Use Undo to retrace your steps.",
    };
  return {
    state: { ...state, path: [...state.path, countryId] },
    message: `Added ${getCountryById(countryId)?.name}.`,
  };
}
export function borderUndo(state: BorderSession): BorderSession {
  return state.path.length > 1
    ? { ...state, path: state.path.slice(0, -1) }
    : state;
}
export function borderHint(state: BorderSession): BorderSession {
  return { ...state, hintUsed: true };
}
export function shortestPath(start: string, goal: string): string[] {
  if (!Object.hasOwn(borderGraph, start) || !Object.hasOwn(borderGraph, goal))
    return [];
  const queue = [[start]],
    visited = new Set([start]);
  for (let i = 0; i < queue.length; i++) {
    const path = queue[i],
      last = path.at(-1)!;
    if (last === goal) return path;
    for (const next of borderGraph[last])
      if (!visited.has(next)) {
        visited.add(next);
        queue.push([...path, next]);
      }
  }
  return [];
}
const object = (value: unknown): value is Record<string, unknown> =>
  Boolean(value && typeof value === "object" && !Array.isArray(value));
const clueCount = (value: unknown): value is number =>
  Number.isInteger(value) && Number(value) >= 1 && Number(value) <= 3;
/** Validate both shape and phase/history consistency before permitting resume. */
export function parseMystery(value: unknown): MysterySession | null {
  if (
    !object(value) ||
    value.version !== 1 ||
    value.contentVersion !== contentVersion ||
    !Number.isInteger(value.index) ||
    Number(value.index) < 0 ||
    Number(value.index) >= mysteries.length ||
    !clueCount(value.clues) ||
    !Array.isArray(value.attempts) ||
    value.attempts.length > mysteries.length ||
    !["answering", "reveal", "complete"].includes(String(value.phase))
  )
    return null;
  for (const attempt of value.attempts)
    if (
      !object(attempt) ||
      typeof attempt.countryId !== "string" ||
      !getCountryById(attempt.countryId) ||
      !clueCount(attempt.clues)
    )
      return null;
  const state = value as unknown as MysterySession;
  if (
    state.attempts.length !==
    state.index + (state.phase === "answering" ? 0 : 1)
  )
    return null;
  if (state.phase === "complete" && state.index !== mysteries.length - 1)
    return null;
  if (
    state.phase !== "answering" &&
    state.attempts.at(-1)?.clues !== state.clues
  )
    return null;
  return {
    version: 1,
    contentVersion,
    index: state.index,
    clues: state.clues,
    phase: state.phase,
    attempts: state.attempts.map(({ countryId, clues }) => ({
      countryId,
      clues,
    })),
  };
}
export function parseBorder(value: unknown): BorderSession | null {
  if (
    !object(value) ||
    value.version !== 1 ||
    value.contentVersion !== contentVersion ||
    typeof value.hintUsed !== "boolean" ||
    !Array.isArray(value.path) ||
    value.path.length < 1 ||
    value.path.length > Object.keys(borderGraph).length
  )
    return null;
  const puzzle = borderPuzzles.find((p) => p.id === value.puzzleId);
  if (
    !puzzle ||
    value.path[0] !== puzzle.start ||
    new Set(value.path).size !== value.path.length
  )
    return null;
  for (let i = 0; i < value.path.length; i++) {
    const id = value.path[i];
    if (
      typeof id !== "string" ||
      !Object.hasOwn(borderGraph, id) ||
      (i > 0 && !borderGraph[value.path[i - 1]].includes(id)) ||
      (i < value.path.length - 1 && id === puzzle.goal)
    )
      return null;
  }
  return {
    version: 1,
    contentVersion,
    puzzleId: puzzle.id,
    path: [...value.path],
    hintUsed: value.hintUsed,
  };
}

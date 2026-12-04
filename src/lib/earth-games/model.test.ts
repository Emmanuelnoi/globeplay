import { describe, expect, it } from "vitest";
import { getCountryById } from "@/lib/countries/country-catalog";
import { borderGraph, borderPuzzles, mysteries } from "./content";
import {
  borderComplete,
  borderHint,
  borderMove,
  borderUndo,
  mysteryGuess,
  mysteryHint,
  mysteryNext,
  mysteryScore,
  newBorder,
  newMystery,
  parseBorder,
  parseMystery,
  shortestPath,
} from "./model";

describe("mystery learning loop", () => {
  it("locks one answer, caps hints and scores the clue count at submission", () => {
    const start = newMystery();
    expect(mysteryNext(start)).toBe(start);
    expect(mysteryGuess(start, "invalid")).toBe(start);
    const hinted = mysteryHint(start);
    const answered = mysteryGuess(hinted, mysteries[0].countryId);
    expect(mysteryScore(answered)).toBe(70);
    expect(mysteryGuess(answered, "FRA")).toBe(answered);
    expect(mysteryHint(answered)).toBe(answered);
    expect(mysteryHint(mysteryHint(mysteryHint(start))).clues).toBe(3);
    expect(mysteryNext(answered)).toMatchObject({
      index: 1,
      clues: 1,
      phase: "answering",
    });
  });
  it("completes five rounds with correct/wrong feedback and stable results", () => {
    let state = newMystery();
    for (let i = 0; i < mysteries.length; i++) {
      state = mysteryGuess(state, i === 0 ? "FRA" : mysteries[i].countryId);
      expect(parseMystery(state)).toEqual(state);
      state = mysteryNext(state);
      expect(parseMystery(state)).toEqual(state);
    }
    expect(state.phase).toBe("complete");
    expect(mysteryScore(state)).toBe(400);
    expect(mysteryNext(state)).toBe(state);
    expect(mysteryGuess(state, "KEN")).toBe(state);
  });
  it("rejects corrupt, future-version and inconsistent histories", () => {
    const initial = newMystery();
    for (const value of [
      null,
      [],
      {},
      { ...initial, version: 2 },
      { ...initial, contentVersion: "future" },
      { ...initial, index: 1 },
      { ...initial, phase: "complete" },
      { ...initial, clues: 4 },
      { ...initial, index: 0.5 },
      { ...initial, attempts: [{ countryId: "KEN", clues: 1 }] },
      { ...mysteryGuess(initial, "KEN"), clues: 2 },
    ])
      expect(parseMystery(value)).toBeNull();
  });
});

describe("border puzzle rules", () => {
  it("validates board identities, symmetric edges and reachable goals", () => {
    for (const [id, neighbours] of Object.entries(borderGraph)) {
      expect(getCountryById(id)).toBeDefined();
      expect(neighbours).not.toContain(id);
      expect(new Set(neighbours).size).toBe(neighbours.length);
      for (const neighbour of neighbours)
        expect(borderGraph[neighbour]).toContain(id);
    }
    expect(
      borderPuzzles.map((p) => shortestPath(p.start, p.goal).length - 1),
    ).toEqual([2, 2, 4]);
    expect(shortestPath("unknown", "ITA")).toEqual([]);
  });
  it("accepts each alternative shortest Germany to Italy route", () => {
    for (const via of ["FRA", "CHE", "AUT"]) {
      let state = newBorder("alpine-options");
      state = borderMove(state, via).state;
      state = borderMove(state, "ITA").state;
      expect(borderComplete(state)).toBe(true);
      expect(parseBorder(state)).toEqual(state);
      expect(borderMove(state, "CHE").state).toBe(state);
    }
  });
  it("keeps invalid moves unchanged and supports hint/undo", () => {
    const start = newBorder("iberian-link");
    expect(borderUndo(start)).toBe(start);
    expect(borderMove(start, "ITA").state).toBe(start);
    expect(borderMove(start, "KEN").message).toContain("outside");
    const moved = borderMove(borderHint(start), "ESP").state;
    expect(borderMove(moved, "PRT").message).toContain("Undo");
    expect(borderUndo(moved)).toEqual({ ...start, hintUsed: true });
    expect(start.path).toEqual(["PRT"]);
  });
  it("rejects fabricated, cyclic or post-goal saved routes", () => {
    const start = newBorder("iberian-link");
    for (const value of [
      null,
      {},
      { ...start, version: 2 },
      { ...start, puzzleId: "x" },
      { ...start, path: ["ESP"] },
      { ...start, path: ["PRT", "ITA"] },
      { ...start, path: ["PRT", "ESP", "PRT"] },
      { ...start, path: ["PRT", "ESP", "FRA", "CHE"] },
      { ...start, path: ["PRT", "__proto__"] },
    ])
      expect(parseBorder(value)).toBeNull();
    expect(() => newBorder("unknown")).toThrow();
  });
});

it("ships five distinct mysteries with three clues and attributed explanations", () => {
  expect(new Set(mysteries.map((m) => m.countryId)).size).toBe(5);
  for (const mystery of mysteries) {
    expect(getCountryById(mystery.countryId)).toBeDefined();
    expect(mystery.clues).toHaveLength(3);
    expect(mystery.objective.length).toBeGreaterThan(10);
    expect(mystery.revisitClue).not.toBe(mystery.clues[0]);
    expect(mystery.sources.length).toBeGreaterThan(0);
    for (const source of mystery.sources)
      expect(new URL(source.url).protocol).toBe("https:");
  }
});

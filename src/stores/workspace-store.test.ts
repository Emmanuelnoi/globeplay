import { describe, expect, it } from "vitest";

import { parseWorkspaceMode, workspaceModeSchema } from "./workspace-store";

describe("workspace mode contract", () => {
  it.each(["explore", "quiz", "expeditions", "rankings"])(
    "accepts the supported %s mode",
    (mode) => expect(workspaceModeSchema.parse(mode)).toBe(mode),
  );

  it("falls back to explore for malformed URL state", () => {
    expect(parseWorkspaceMode("migration")).toBe("explore");
    expect(parseWorkspaceMode(undefined)).toBe("explore");
  });
});

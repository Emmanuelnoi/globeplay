// @vitest-environment node
import { expect, it } from "vitest";
import config from "../../../next.config";

it.each(["daily", "competitive-quiz", "competitive-status", "rankings"])(
  "overrides global headers for the private %s API in production configuration",
  async (path) => {
    const rules = await config.headers!();
    const globalIndex = rules.findIndex((rule) => rule.source === "/(.*)");
    const dailyIndex = rules.findIndex(
      (rule) => rule.source === `/api/${path}`,
    );
    expect(dailyIndex).toBeGreaterThan(globalIndex);
    expect(rules[dailyIndex].headers).toEqual(
      expect.arrayContaining([
        { key: "Referrer-Policy", value: "no-referrer" },
        { key: "Cache-Control", value: "private, no-store" },
      ]),
    );
  },
);

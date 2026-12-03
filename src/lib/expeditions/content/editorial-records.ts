import type { Expedition } from "../contracts";

// These explicit records preserve the documented October 13 agent review.
// Digests were recorded October 27; they do not assert a new source/human review.
const record = (contentDigest: string): Expedition["review"] => ({
  status: "reviewed",
  reviewedOn: "2026-10-13",
  recordedOn: "2026-10-27",
  reviewerRole: "agent-editorial",
  contentVersion: 2,
  contentDigest,
  evidence: "docs/expedition-question-quality.md",
});
export const EDITORIAL_RECORDS = {
  "wonders-of-the-world": record(
    "df3247fba21676d61d0b01913b561161456752da384a515f77ed6ab5e596aa77",
  ),
  "capital-relay": record(
    "ae0f85190cdbf5eccfa6f298f43ed793de80041127736bba1b12cf995f2b2e69",
  ),
  "border-quest": record(
    "ad659531972225c958d8e73da1ca61a31693190ee034cdba562f6f26be781a50",
  ),
  "climate-lines": record(
    "ba83740a82797577ff014bd09f9f81bef4723434e087c261ea511632e37a0146",
  ),
  "time-zone-chase": record(
    "8258fa5ada5e374156834dbb063cd4ae90b36f06667ad9ea5f4883d596856409",
  ),
} as const;

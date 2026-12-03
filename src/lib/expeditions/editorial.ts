import type { Expedition } from "./contracts";

/** A revision fingerprint detects edits; it is not a signature or human approval. */
export async function editorialDigest(pack: Expedition): Promise<string> {
  const { review: _review, ...content } = pack;
  void _review;
  const stable = (value: unknown): unknown =>
    Array.isArray(value)
      ? value.map(stable)
      : value && typeof value === "object"
        ? Object.fromEntries(
            Object.entries(value)
              .sort(([a], [b]) => a.localeCompare(b))
              .map(([key, entry]) => [key, stable(entry)]),
          )
        : value;
  const bytes = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(JSON.stringify(stable(content))),
  );
  return [...new Uint8Array(bytes)]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

export async function editorialRevisionIssues(
  pack: Expedition,
): Promise<string[]> {
  if (
    !pack.review.contentDigest ||
    pack.review.contentVersion !== pack.contentVersion
  )
    return ["Editorial review does not identify this content revision"];
  return (await editorialDigest(pack)) === pack.review.contentDigest
    ? []
    : ["Content changed after its editorial review record"];
}

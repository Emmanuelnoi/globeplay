import { expeditionSchema, MAX_PACK_BYTES, type Expedition } from "./contracts";
import { editorialRevisionIssues } from "./editorial";

export type PackDescriptor = {
  id: string;
  contentVersion: number;
  load: () => Promise<unknown>;
};
export type PackResult =
  | { status: "ready"; pack: Expedition }
  | {
      status: "unavailable";
      reason:
        | "not-found"
        | "load-failed"
        | "invalid-content"
        | "version-mismatch"
        | "unreviewed";
    };

/** Load only on demand. Failures are isolated and retryable; no implicit version upgrade. */
export function createExpeditionRepository(
  descriptors: readonly PackDescriptor[],
) {
  const catalog = new Map<string, PackDescriptor>();
  for (const entry of descriptors) {
    if (catalog.has(entry.id))
      throw new Error("Duplicate expedition catalog ID");
    catalog.set(entry.id, entry);
  }
  const pending = new Map<string, Promise<PackResult>>();
  const ready = new Map<string, Expedition>();
  const load = async (
    id: string,
    expectedVersion?: number,
  ): Promise<PackResult> => {
    const entry = catalog.get(id);
    if (!entry) return { status: "unavailable", reason: "not-found" };
    if (
      expectedVersion !== undefined &&
      expectedVersion !== entry.contentVersion
    )
      return { status: "unavailable", reason: "version-mismatch" };
    const cached = ready.get(id);
    if (cached) return { status: "ready", pack: structuredClone(cached) };
    let request = pending.get(id);
    if (!request) {
      request = (async (): Promise<PackResult> => {
        let raw: unknown;
        try {
          raw = await entry.load();
        } catch {
          return { status: "unavailable", reason: "load-failed" };
        }
        try {
          const encoded = typeof raw === "string" ? raw : JSON.stringify(raw);
          if (
            typeof encoded !== "string" ||
            new TextEncoder().encode(encoded).length > MAX_PACK_BYTES
          )
            return { status: "unavailable", reason: "invalid-content" };
          const result = expeditionSchema.safeParse(JSON.parse(encoded));
          if (!result.success)
            return { status: "unavailable", reason: "invalid-content" };
          if (
            result.data.id !== id ||
            result.data.contentVersion !== entry.contentVersion
          )
            return { status: "unavailable", reason: "version-mismatch" };
          if (result.data.review.status !== "reviewed")
            return { status: "unavailable", reason: "unreviewed" };
          if (
            result.data.contentVersion >= 2 &&
            (!result.data.review.reviewerRole ||
              !result.data.review.evidence ||
              (await editorialRevisionIssues(result.data)).length)
          )
            return { status: "unavailable", reason: "unreviewed" };
          ready.set(id, result.data);
          return { status: "ready", pack: result.data };
        } catch {
          return { status: "unavailable", reason: "invalid-content" };
        }
      })();
      pending.set(id, request);
    }
    try {
      const result = await request;
      return result.status === "ready"
        ? { status: "ready", pack: structuredClone(result.pack) }
        : result;
    } finally {
      if (pending.get(id) === request) pending.delete(id);
    }
  };
  return {
    list: () =>
      Array.from(catalog.values(), ({ id, contentVersion }) => ({
        id,
        contentVersion,
      })),
    load,
  };
}

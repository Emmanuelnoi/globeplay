import { openProgressDatabase } from "@/lib/storage/database";
import { restoreCustomJourney, validOwner, type CustomJourney } from "./model";

export function customJourneyKey(owner: string) {
  if (!validOwner(owner)) throw new Error("Invalid journey owner");
  return `custom-journey:${owner}`;
}
export type JourneySnapshot = ReturnType<typeof restoreCustomJourney> & {
  token: string | null;
};
export async function loadCustomJourney(
  owner: string,
): Promise<JourneySnapshot> {
  const db = await openProgressDatabase();
  try {
    const row = await db.get("metadata", customJourneyKey(owner));
    const restored = restoreCustomJourney(row?.payload, owner);
    const wrapperInvalid = Boolean(
      row && (row.kind !== "custom-journey" || row.schemaVersion !== 1),
    );
    return {
      record: wrapperInvalid
        ? { ...restored.record, phase: "draft", index: 0 }
        : restored.record,
      repaired: wrapperInvalid || restored.repaired,
      token: row ? JSON.stringify(row) : null,
    };
  } finally {
    db.close();
  }
}
/** One owner-scoped metadata row; atomic compare-and-swap, no outbox or score writes. */
export async function saveCustomJourney(
  record: CustomJourney,
  expected: string | null,
) {
  if (restoreCustomJourney(record, record.owner).repaired)
    throw new Error("Invalid custom journey");
  const db = await openProgressDatabase();
  try {
    const tx = db.transaction("metadata", "readwrite");
    void tx.done.catch(() => {});
    const row = await tx.store.get(customJourneyKey(record.owner));
    if ((row ? JSON.stringify(row) : null) !== expected) {
      await tx.done;
      return { status: "conflict" as const };
    }
    const saved = {
      ...record,
      revision: record.revision + 1,
      updatedAt: new Date().toISOString(),
    };
    const next = {
      id: customJourneyKey(record.owner),
      schemaVersion: 1,
      kind: "custom-journey",
      payload: saved,
    };
    await tx.store.put(next);
    await tx.done;
    return {
      status: "saved" as const,
      record: saved,
      token: JSON.stringify(next),
    };
  } finally {
    db.close();
  }
}

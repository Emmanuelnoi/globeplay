// @vitest-environment node
import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";
import { deleteDB } from "idb";
import { beforeEach, expect, it } from "vitest";
import { openProgressDatabase, PROGRESS_DATABASE } from "./database";
import { exportLocalProgress } from "./recovery";
import {
  decodeRecoveryValue,
  previewLocalRestore,
  restoreLocalProgress,
} from "./recovery-import";
import { createAccountStore } from "@/lib/sync/account-store";
import { encodeStoredValue } from "./checksum";

const a = "11111111-1111-4111-8111-111111111111";
const b = "22222222-2222-4222-8222-222222222222";
const id = "33333333-3333-4333-8333-333333333333";
const time = "2026-10-03T12:00:00.000Z";
const session = {
  schemaVersion: 1 as const,
  id,
  data: {
    id,
    configuration: {
      mode: "capital-match" as const,
      difficulty: "easy" as const,
      questionCount: 1,
      practice: true,
    },
    questions: [
      {
        id: "q1",
        type: "capital-match" as const,
        prompt: "Capital?",
        correctAnswer: "Paris",
      },
    ],
    results: [
      {
        questionId: "q1",
        selectedAnswer: "Paris",
        correctAnswer: "Paris",
        isCorrect: true,
        timeSpent: 2,
        pointsEarned: 100,
        streakAtTime: 1,
      },
    ],
    completed: true,
    finalScore: 100,
    bestStreak: 1,
    startTime: time,
    endTime: time,
  },
};
beforeEach(() => {
  globalThis.indexedDB = new IDBFactory();
});
async function backup() {
  const db = await openProgressDatabase();
  await db.put("sessions", session);
  await createAccountStore(db, a).adoptGuestQuiz(
    id,
    "fixture-v1",
    "fixture-v1",
  );
  await createAccountStore(db, a).setConsent(true);
  await db.put("metadata", {
    id: `cloud-snapshot:${b}`,
    schemaVersion: 1,
    kind: "cloud-snapshot",
    payload: { privateHistory: "other-account-history" },
  });
  await db.put("metadata", {
    id: `cloud-future:${b}`,
    schemaVersion: 2,
    kind: "cloud-future",
    payload: { secret: "future-private-data" },
  });
  db.close();
  return exportLocalProgress({ getItem: () => null });
}
it("excludes all account queues/cache/preferences, preserves ownership and leaves source data untouched", async () => {
  const value = await backup();
  expect(value.accountRecovery).toEqual({
    policy: "device-only-v1",
    ownershipMarkers: 1,
    excludedAccountEntries: 4,
  });
  const serialized = JSON.stringify(value);
  expect(serialized).not.toContain("other-account-history");
  expect(serialized).not.toContain("future-private-data");
  expect(serialized).not.toContain("cloud-operation:");
  expect(serialized).not.toContain("cloud-consent:");
  expect(serialized).not.toContain(b);
  expect(serialized).toContain(`cloud-guest-quiz:${id}`);
  const db = await openProgressDatabase();
  expect((await createAccountStore(db, a).list()).length).toBe(1);
  expect(await createAccountStore(db, a).readConsent()).toBe(true);
  expect(await db.get("metadata", `cloud-snapshot:${b}`)).toBeDefined();
  db.close();
});
it("restores ownership atomically without granting consent or silently rebuilding account queues", async () => {
  const text = JSON.stringify(await backup());
  await deleteDB(PROGRESS_DATABASE);
  const preview = await previewLocalRestore(text);
  expect(preview.ownership).toEqual({ added: 1, duplicates: 0, conflicts: 0 });
  expect(await indexedDB.databases()).toEqual([]);
  await restoreLocalProgress(text, preview.fingerprint);
  const db = await openProgressDatabase();
  const sa = createAccountStore(db, a),
    sb = createAccountStore(db, b);
  expect(await sa.list()).toEqual([]);
  expect(await sa.readConsent()).toBe(false);
  expect(await sa.readSnapshot()).toBeNull();
  await expect(
    sb.adoptGuestQuiz(id, "fixture-v1", "fixture-v1"),
  ).rejects.toThrow("already assigned");
  expect(await db.get("sessions", id)).toEqual(session);
  await sa.adoptGuestQuiz(id, "fixture-v1", "fixture-v1");
  expect((await sa.list()).length).toBe(1);
  db.close();
  const replay = await previewLocalRestore(text);
  expect(replay.ownership.duplicates).toBe(1);
});
it("blocks conflicting owner or fingerprint without restoring any other records", async () => {
  const text = JSON.stringify(await backup());
  await deleteDB(PROGRESS_DATABASE);
  const db = await openProgressDatabase();
  const marker = {
    id: `cloud-guest-quiz:${id}`,
    schemaVersion: 1,
    kind: "cloud-guest-binding",
    payload: { ownerId: b, fingerprint: "0".repeat(64) },
  };
  await db.put("metadata", marker);
  db.close();
  const preview = await previewLocalRestore(text);
  expect(preview.ownership.conflicts).toBe(1);
  await expect(restoreLocalProgress(text, preview.fingerprint)).rejects.toThrow(
    "Conflicting account ownership",
  );
  const check = await openProgressDatabase();
  expect(await check.count("sessions")).toBe(0);
  expect(await check.get("metadata", marker.id)).toEqual(marker);
  check.close();
});
it("restores native quiz origin/version markers without granting transport", async () => {
  await backup();
  const db = await openProgressDatabase();
  const origin = {
    id: `cloud-quiz-origin:${id}`,
    schemaVersion: 1,
    kind: "cloud-quiz-origin",
    payload: {
      ownerId: a,
      contentVersion: "fixture-v1",
      scoringVersion: "fixture-v1",
    },
  };
  await db.put("metadata", origin);
  db.close();
  const text = JSON.stringify(
    await exportLocalProgress({ getItem: () => null }),
  );
  await deleteDB(PROGRESS_DATABASE);
  const preview = await previewLocalRestore(text);
  expect(preview.ownership.added).toBe(2);
  await restoreLocalProgress(text, preview.fingerprint);
  const restored = await openProgressDatabase();
  expect(await restored.get("metadata", origin.id)).toEqual(origin);
  expect(
    await restored.get("metadata", `cloud-permission:${a}`),
  ).toBeUndefined();
  expect(await createAccountStore(restored, a).list()).toEqual([]);
  await createAccountStore(restored, a).adoptGuestQuiz(
    id,
    "fixture-v1",
    "fixture-v1",
  );
  expect(await createAccountStore(restored, a).list()).toHaveLength(1);
  restored.close();
});
it("blocks a completed claim whose owner differs from the existing native origin", async () => {
  const text = JSON.stringify(await backup());
  await deleteDB(PROGRESS_DATABASE);
  const db = await openProgressDatabase();
  const origin = {
    id: `cloud-quiz-origin:${id}`,
    schemaVersion: 1,
    kind: "cloud-quiz-origin",
    payload: {
      ownerId: b,
      contentVersion: "fixture-v1",
      scoringVersion: "fixture-v1",
    },
  };
  await db.put("metadata", origin);
  db.close();
  const preview = await previewLocalRestore(text);
  expect(preview.ownership.conflicts).toBe(1);
  await expect(restoreLocalProgress(text, preview.fingerprint)).rejects.toThrow(
    "Conflicting account ownership",
  );
  const check = await openProgressDatabase();
  expect(await check.count("sessions")).toBe(0);
  expect(await check.get("metadata", origin.id)).toEqual(origin);
  check.close();
});
it("refuses a stale preview when only an ownership marker changes", async () => {
  const text = JSON.stringify(await backup());
  await deleteDB(PROGRESS_DATABASE);
  const preview = await previewLocalRestore(text);
  const db = await openProgressDatabase();
  await db.put("metadata", {
    id: `cloud-guest-quiz:${id}`,
    schemaVersion: 1,
    kind: "cloud-guest-binding",
    payload: { ownerId: a, fingerprint: "0".repeat(64) },
  });
  db.close();
  await expect(restoreLocalProgress(text, preview.fingerprint)).rejects.toThrow(
    "changed since preview",
  );
});
it("never assigns a restored marker to a different existing quiz with the same ID", async () => {
  const text = JSON.stringify(await backup());
  await deleteDB(PROGRESS_DATABASE);
  const db = await openProgressDatabase();
  const different = { ...session, data: { ...session.data, finalScore: 50 } };
  await db.put("sessions", different);
  db.close();
  const preview = await previewLocalRestore(text);
  expect(preview.counts.sessions.conflicts).toBe(1);
  expect(preview.ownership.conflicts).toBe(1);
  await expect(restoreLocalProgress(text, preview.fingerprint)).rejects.toThrow(
    "Conflicting account ownership",
  );
  const check = await openProgressDatabase();
  expect(await check.get("metadata", `cloud-guest-quiz:${id}`)).toBeUndefined();
  expect(await check.get("sessions", id)).toEqual(different);
  check.close();
});
it("rejects future/malformed ownership markers rather than discarding transfer guards", async () => {
  const value = await backup();
  const db = await openProgressDatabase();
  const row = await db.get("metadata", `cloud-guest-quiz:${id}`);
  await db.put("metadata", { ...row!, schemaVersion: 2 });
  db.close();
  await expect(exportLocalProgress({ getItem: () => null })).rejects.toThrow();
  const capture = decodeRecoveryValue(value.data) as {
    databases: Array<{
      name: string;
      stores: Record<
        string,
        Array<{ key: unknown; value: { schemaVersion: number } }>
      >;
    }>;
  };
  capture.databases
    .find((item) => item.name === PROGRESS_DATABASE)!
    .stores.metadata.find(
      (entry) => entry.key === `cloud-guest-quiz:${id}`,
    )!.value.schemaVersion = 2;
  value.data = JSON.parse(encodeStoredValue(capture));
  await expect(previewLocalRestore(JSON.stringify(value))).rejects.toThrow();
});
it("skips account metadata in older unfiltered backups and refuses duplicated ownership entries", async () => {
  const value = await backup();
  const capture = decodeRecoveryValue(value.data) as {
    databases: Array<{
      name: string;
      stores: Record<string, Array<{ key: unknown; value: unknown }>>;
    }>;
  };
  const metadata = capture.databases.find(
    (item) => item.name === PROGRESS_DATABASE,
  )!.stores.metadata;
  metadata.push({
    key: `cloud-operation:${b}:key`,
    value: {
      id: `cloud-operation:${b}:key`,
      schemaVersion: 1,
      kind: "cloud-operation",
      payload: { private: true },
    },
  });
  value.data = JSON.parse(encodeStoredValue(capture));
  await deleteDB(PROGRESS_DATABASE);
  const preview = await previewLocalRestore(JSON.stringify(value));
  expect(preview.excludedAccountEntries).toBe(1);
  await restoreLocalProgress(JSON.stringify(value), preview.fingerprint);
  const db = await openProgressDatabase();
  expect(await db.get("metadata", `cloud-operation:${b}:key`)).toBeUndefined();
  db.close();
  metadata.push(
    metadata.find((entry) => entry.key === `cloud-guest-quiz:${id}`)!,
  );
  value.data = JSON.parse(encodeStoredValue(capture));
  await expect(previewLocalRestore(JSON.stringify(value))).rejects.toThrow(
    "Duplicate",
  );
});
it("round-trips the actual native quiz queue key without dispatching it", async () => {
  const db = await openProgressDatabase();
  await db.put("sessions", session);
  await db.put("outbox", {
    schemaVersion: 1,
    id: `quiz:${id}:completed`,
    entity: "session",
    entityId: id,
    operation: "upsert",
    localVersion: 1,
    createdAt: time,
    attempts: 0,
    lastError: null,
    nextAttemptAt: null,
    idempotencyKey: `anonymous:quiz:${id}:completed`,
    payload: session,
  });
  db.close();
  const text = JSON.stringify(
    await exportLocalProgress({ getItem: () => null }),
  );
  await deleteDB(PROGRESS_DATABASE);
  const preview = await previewLocalRestore(text);
  expect(preview.counts.outbox.added).toBe(1);
  await restoreLocalProgress(text, preview.fingerprint);
  const check = await openProgressDatabase();
  expect(await check.count("outbox")).toBe(1);
  expect(await check.count("sessions")).toBe(1);
  check.close();
});

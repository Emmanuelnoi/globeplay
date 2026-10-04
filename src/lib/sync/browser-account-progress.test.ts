// @vitest-environment node
import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";
import { beforeEach, afterEach, expect, it, vi } from "vitest";
import {
  openProgressDatabase,
  type ProgressConnection,
} from "@/lib/storage/database";
import { createAccountProgressController } from "./browser-account-progress";
import { createAccountStore } from "./account-store";
import { writeProgressPermission } from "./progress-permission";
import type { AccountClient } from "@/lib/auth/account";
import type { createModernProgressRepository } from "./modern-repository";

const a = "11111111-1111-4111-8111-111111111111",
  b = "22222222-2222-4222-8222-222222222222",
  id = "33333333-3333-4333-8333-333333333333";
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
let db: ProgressConnection;
beforeEach(async () => {
  globalThis.indexedDB = new IDBFactory();
  db = await openProgressDatabase();
});
afterEach(() => {
  db.close();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});
function fixture() {
  let owner: string | null = a,
    online = true;
  const client = {
    auth: {
      signOut: vi.fn().mockResolvedValue({ error: null }),
      getUser: vi.fn(async () => ({
        data: { user: owner ? { id: owner } : null },
        error: null,
      })),
    },
  } as unknown as AccountClient;
  const remote = {
    ownerId: a,
    quizPage: vi.fn().mockResolvedValue({ quizzes: [], next: null }),
    discoveryPage: vi.fn().mockResolvedValue({ discoveries: [], next: null }),
    profile: vi.fn().mockResolvedValue({ id: a, displayName: "Test explorer" }),
    saveQuiz: vi.fn(async (_session, key) => ({
      ownerId: a,
      deliveryKey: key,
    })),
    recordDiscovery: vi.fn(async (event) => ({
      ownerId: a,
      deliveryKey: `discovery:${event.eventId}`,
    })),
  } as unknown as ReturnType<typeof createModernProgressRepository>;
  const changed = vi.fn();
  const controller = createAccountProgressController({
    ownerId: a,
    db,
    client,
    remote,
    changed,
    online: () => online,
  });
  return {
    controller,
    client,
    remote,
    changed,
    switchTo: (value: string | null) => {
      owner = value;
    },
    goOffline: () => {
      online = false;
    },
  };
}
it("does not grant permission, adopt history or dispatch RPCs on sign-in/status/preview", async () => {
  await db.put("sessions", session);
  const f = fixture();
  expect((await f.controller.status()).enabled).toBe(false);
  expect((await f.controller.preview()).quizzes).toHaveLength(1);
  await f.controller.syncNow();
  expect(await createAccountStore(db, a).list()).toEqual([]);
  expect(f.remote.saveQuiz).not.toHaveBeenCalled();
  f.controller.close();
});
it("unknown imported practice provenance stays device-only", async () => {
  const unknown = structuredClone(session);
  Reflect.deleteProperty(unknown.data.configuration, "practice");
  await db.put("sessions", unknown);
  const f = fixture();
  expect(await f.controller.preview()).toMatchObject({
    quizzes: [],
    unsupported: 1,
  });
  await expect(
    f.controller.grant({ sessionIds: [id], confirmFutureProgress: true }),
  ).rejects.toThrow("changed");
  f.controller.close();
});
it("actual discovery events require permission and replay one stable event without adopting aggregates", async () => {
  const f = fixture();
  const event = {
    eventId: id,
    countryId: "FRA",
    source: "search",
    occurredAt: time,
  };
  await f.controller.recordInteraction(event);
  expect(await createAccountStore(db, a).list()).toEqual([]);
  await f.controller.grant({ sessionIds: [], confirmFutureProgress: true });
  await f.controller.recordInteraction(event);
  await f.controller.recordInteraction(event);
  expect(await createAccountStore(db, a).list()).toHaveLength(1);
  await f.controller.syncNow();
  expect(f.remote.recordDiscovery).toHaveBeenCalledOnce();
  expect(await db.count("discoveries")).toBe(0);
  f.controller.close();
});
it("deletion failure pauses transport but retains all local records", async () => {
  await db.put("sessions", session);
  const f = fixture();
  await f.controller.grant({ sessionIds: [id], confirmFutureProgress: true });
  vi.stubGlobal(
    "fetch",
    vi
      .fn()
      .mockResolvedValue(
        new Response(JSON.stringify({ ok: false }), { status: 503 }),
      ),
  );
  await expect(
    f.controller.deleteAccount({
      confirmation: "DELETE SHARED ACCOUNT",
      password: "fixture-password",
    }),
  ).rejects.toThrow("did not complete");
  expect(await f.controller.status()).toMatchObject({
    enabled: false,
    pending: 1,
  });
  expect(await db.get("sessions", id)).toEqual(session);
  expect(f.client.auth.signOut).not.toHaveBeenCalled();
  f.controller.close();
});
it("successful deletion clears only its own cache/queue and never signs out a replacement account", async () => {
  await db.put("sessions", session);
  const f = fixture();
  await f.controller.grant({ sessionIds: [id], confirmFutureProgress: true });
  const other = createAccountStore(db, b);
  await other.setConsent(true);
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => {
      f.switchTo(b);
      f.controller.close(); // Auth-change callback disposes the pinned controller.
      return new Response(JSON.stringify({ ok: true, deletedOwnerId: a }));
    }),
  );
  expect(
    await f.controller.deleteAccount({
      confirmation: "DELETE SHARED ACCOUNT",
      password: "fixture-password",
    }),
  ).toEqual({ deleted: true, deviceCleanup: true });
  expect(await createAccountStore(db, a).list()).toEqual([]);
  expect(await other.readConsent()).toBe(true);
  expect(await db.get("sessions", id)).toEqual(session);
  expect(await db.get("metadata", `cloud-guest-quiz:${id}`)).toBeDefined();
  expect(f.client.auth.signOut).not.toHaveBeenCalled();
});
it("requires explicit consent, stages only selected history, then delivers exact receipts", async () => {
  await db.put("sessions", session);
  const f = fixture();
  await expect(
    f.controller.grant({
      sessionIds: [id],
      confirmFutureProgress: false as true,
    }),
  ).rejects.toThrow("Explicit");
  await expect(
    f.controller.grant({ sessionIds: [id, id], confirmFutureProgress: true }),
  ).rejects.toThrow("Explicit");
  const granted = await f.controller.grant({
    sessionIds: [id],
    confirmFutureProgress: true,
  });
  expect(granted).toMatchObject({ enabled: true, pending: 1 });
  expect(f.remote.saveQuiz).not.toHaveBeenCalled();
  const sent = await f.controller.syncNow();
  expect(sent).toMatchObject({ pending: 0, blocked: 0 });
  expect(f.remote.saveQuiz).toHaveBeenCalledOnce();
  expect(await db.get("sessions", id)).toEqual(session);
  f.controller.close();
});
it("unselected history remains guest and already assigned history cannot transfer", async () => {
  await db.put("sessions", session);
  await createAccountStore(db, b).adoptGuestQuiz(id, "v1", "v1");
  const f = fixture();
  expect(await f.controller.preview()).toMatchObject({
    quizzes: [],
    assignedElsewhere: 1,
  });
  await expect(
    f.controller.grant({ sessionIds: [id], confirmFutureProgress: true }),
  ).rejects.toThrow("changed");
  await f.controller.grant({ sessionIds: [], confirmFutureProgress: true });
  expect(await createAccountStore(db, a).list()).toEqual([]);
  f.controller.close();
});
it("pausing keeps queue and originals, and old interest preferences do not grant uploads", async () => {
  await db.put("sessions", session);
  await createAccountStore(db, a).setConsent(true);
  const f = fixture();
  expect((await f.controller.status()).enabled).toBe(false);
  await f.controller.grant({ sessionIds: [id], confirmFutureProgress: true });
  await f.controller.pause();
  expect(await f.controller.syncNow()).toMatchObject({
    enabled: false,
    pending: 1,
    phase: "paused",
  });
  expect(f.remote.saveQuiz).not.toHaveBeenCalled();
  expect(await db.get("sessions", id)).toEqual(session);
  f.controller.close();
});
it("retains committed queue while offline and rejects a changed owner before remote delivery", async () => {
  await db.put("sessions", session);
  const f = fixture();
  await f.controller.grant({ sessionIds: [id], confirmFutureProgress: true });
  f.goOffline();
  expect(await f.controller.syncNow()).toMatchObject({
    phase: "offline",
    pending: 1,
  });
  f.controller.close();
  await expect(f.controller.status()).rejects.toThrow();
  const switched = fixture();
  switched.switchTo(b);
  await expect(switched.controller.syncNow()).rejects.toThrow();
  expect(switched.remote.saveQuiz).not.toHaveBeenCalled();
  expect(await createAccountStore(db, a).list()).toHaveLength(1);
  switched.controller.close();
});
it("refresh/export are explicit and account scoped, without adopting guest records", async () => {
  const f = fixture();
  const data = await f.controller.exportData();
  expect(data).toMatchObject({
    format: "globeplay-account-export",
    profile: { id: a },
    quizzes: [],
    discoveries: [],
  });
  expect(f.remote.saveQuiz).not.toHaveBeenCalled();
  expect(await createAccountStore(db, a).list()).toEqual([]);
  f.controller.close();
});
it("malformed/future permission remains intact and cannot be overwritten by grant/pause", async () => {
  const row = {
    id: `cloud-permission:${a}`,
    schemaVersion: 2,
    kind: "cloud-permission",
    payload: { ownerId: a, enabled: true },
  };
  await db.put("metadata", row);
  await expect(writeProgressPermission(db, a, false)).rejects.toThrow();
  expect(await db.get("metadata", row.id)).toEqual(row);
});

// @vitest-environment node
import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";
import { beforeEach, expect, it, vi } from "vitest";
import type { AccountClient } from "@/lib/auth/account";
import { openBrowserSyncStatus } from "./browser-status";
import { openProgressDatabase } from "@/lib/storage/database";

const a = "11111111-1111-4111-8111-111111111111";
const b = "22222222-2222-4222-8222-222222222222";
beforeEach(() => {
  globalThis.indexedDB = new IDBFactory();
});
function fixture(owner = a) {
  const user = vi
    .fn()
    .mockResolvedValue({ data: { user: { id: owner } }, error: null });
  const unsubscribe = vi.fn();
  const subscribe = vi
    .fn()
    .mockReturnValue({ data: { subscription: { unsubscribe } } });
  return {
    user,
    unsubscribe,
    subscribe,
    client: {
      auth: { getUser: user, onAuthStateChange: subscribe },
    } as unknown as AccountClient,
  };
}
it("stores consent per account without adopting guest progress or enabling writes", async () => {
  const fa = fixture(),
    fb = fixture(b);
  const sa = await openBrowserSyncStatus(a, fa.client);
  const sb = await openBrowserSyncStatus(b, fb.client);
  try {
    expect(await sa.status()).toEqual({
      consent: false,
      pending: 0,
      blocked: 0,
      writesEnabled: false,
    });
    expect((await sa.setConsent(true)).consent).toBe(true);
    expect((await sb.status()).consent).toBe(false);
    expect((await sa.setConsent(false)).consent).toBe(false);
    const db = await openProgressDatabase();
    expect(await db.getAll("sessions")).toEqual([]);
    expect(await db.getAll("outbox")).toEqual([]);
    expect(
      (await db.getAll("metadata"))
        .filter((row) => row.id !== "schema")
        .map((row) => row.kind),
    ).toEqual(["cloud-consent"]);
    db.close();
  } finally {
    sa.close();
    sb.close();
  }
  expect(fa.unsubscribe).toHaveBeenCalledOnce();
});
it("fails closed before storage writes when verification changes or auth events fire", async () => {
  const f = fixture();
  const service = await openBrowserSyncStatus(a, f.client);
  try {
    f.user.mockResolvedValue({ data: { user: { id: b } }, error: null });
    await expect(service.setConsent(true)).rejects.toThrow();
    f.user.mockResolvedValue({ data: { user: { id: a } }, error: null });
    f.subscribe.mock.calls[0][0]("SIGNED_OUT");
    await expect(service.setConsent(true)).rejects.toThrow();
    const db = await openProgressDatabase();
    expect(
      (await db.getAll("metadata")).filter((row) => row.id !== "schema"),
    ).toEqual([]);
    db.close();
  } finally {
    service.close();
  }
});
it("refuses incompatible consent metadata without overwriting it", async () => {
  const db = await openProgressDatabase();
  const row = {
    id: `cloud-consent:${a}`,
    schemaVersion: 2,
    kind: "cloud-consent",
    payload: { ownerId: a, enabled: true },
  };
  await db.put("metadata", row);
  const service = await openBrowserSyncStatus(a, fixture().client);
  try {
    await expect(service.status()).rejects.toThrow();
    await expect(service.setConsent(false)).rejects.toThrow();
    expect(await db.get("metadata", row.id)).toEqual(row);
  } finally {
    service.close();
    db.close();
  }
});

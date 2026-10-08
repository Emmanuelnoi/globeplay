// @vitest-environment node
import { expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { outboxSchema, discoverySchema } from "@/lib/storage/schemas";
import { createProgressReceiptRepository } from "./receipt-repository";
import type { CloudDatabase } from "./database-contract";

const owner = "11111111-1111-4111-8111-111111111111";
const other = "22222222-2222-4222-8222-222222222222";
const time = "2026-10-01T12:00:00Z";
const record = discoverySchema.parse({
  schemaVersion: 1,
  id: "FRA",
  data: {
    countryId: "FRA",
    countryName: "France",
    discoveryMethod: "search",
    firstDiscoveredAt: time,
    lastInteractedAt: time,
    interactionCount: 1,
  },
});
const operation = outboxSchema.parse({
  schemaVersion: 1,
  id: "op1",
  entity: "discovery",
  entityId: "FRA",
  operation: "upsert",
  localVersion: 1,
  createdAt: time,
  attempts: 0,
  lastError: null,
  nextAttemptAt: null,
  idempotencyKey: "anonymous:op1",
  payload: record,
});
const row = {
  owner_id: owner,
  idempotency_key: operation.idempotencyKey,
  entity: "discovery",
  entity_id: "FRA",
  schema_version: 1,
  payload: record,
  created_at: time,
};
function fixture() {
  const getUser = vi
    .fn()
    .mockResolvedValue({ data: { user: { id: owner } }, error: null });
  const receipt = vi.fn().mockResolvedValue({ data: row, error: null });
  const eq = vi.fn().mockReturnThis(),
    gt = vi.fn().mockReturnThis();
  const result = { data: [row], error: null as unknown };
  const query = {
    eq,
    gt,
    order: vi.fn().mockReturnThis(),
    limit: vi.fn().mockReturnThis(),
    single: receipt,
    then: (resolve: (value: typeof result) => unknown) =>
      Promise.resolve(result).then(resolve),
  };
  const upsert = vi.fn().mockResolvedValue({ error: null });
  const from = vi
    .fn()
    .mockReturnValue({ upsert, select: vi.fn().mockReturnValue(query) });
  const client = {
    auth: { getUser },
    from,
  } as unknown as SupabaseClient<CloudDatabase>;
  return {
    repo: createProgressReceiptRepository(client, owner),
    getUser,
    receipt,
    upsert,
    from,
    eq,
    gt,
    result,
  };
}
it("appends idempotently and acknowledges only an exact persisted receipt for the bound owner", async () => {
  const f = fixture();
  await expect(f.repo.append(operation)).resolves.toEqual({
    idempotencyKey: operation.idempotencyKey,
    ownerId: owner,
  });
  await expect(f.repo.append(operation)).resolves.toEqual({
    idempotencyKey: operation.idempotencyKey,
    ownerId: owner,
  });
  expect(f.upsert).toHaveBeenCalledWith(
    expect.objectContaining({ owner_id: owner, payload: record }),
    { onConflict: "owner_id,idempotency_key", ignoreDuplicates: true },
  );
  expect(f.eq).toHaveBeenCalledWith("owner_id", owner);
  expect(f.getUser).toHaveBeenCalledTimes(4);
});
it("refuses anonymous/other-account operations before any database call", async () => {
  const f = fixture();
  f.getUser.mockResolvedValue({ data: { user: { id: other } }, error: null });
  await expect(f.repo.append(operation)).rejects.toThrow(/Account/);
  await expect(f.repo.listPage()).rejects.toThrow(/Account/);
  expect(f.from).not.toHaveBeenCalled();
});
it("fails closed and sanitizes unexpected identity-provider failures", async () => {
  const f = fixture();
  f.getUser.mockRejectedValue(new Error("private-provider-detail"));
  await expect(f.repo.append(operation)).rejects.toThrow(
    "Account changed or unavailable; local progress retained",
  );
  expect(f.from).not.toHaveBeenCalled();
});
it("ignores stale receipts and reads after an account switches mid-request", async () => {
  const f = fixture();
  f.getUser
    .mockResolvedValueOnce({ data: { user: { id: owner } }, error: null })
    .mockResolvedValue({ data: { user: { id: other } }, error: null });
  await expect(f.repo.append(operation)).rejects.toThrow(/Account/);
  const read = fixture();
  read.getUser
    .mockResolvedValueOnce({ data: { user: { id: owner } }, error: null })
    .mockResolvedValue({ data: { user: { id: other } }, error: null });
  await expect(read.repo.listPage()).rejects.toThrow(/Account/);
});
it("retains the queued operation when an idempotency key collides or receipt is malformed", async () => {
  for (const changed of [
    { ...row, owner_id: other },
    { ...row, entity_id: "DEU" },
    { ...row, idempotency_key: "different" },
    {
      ...row,
      payload: { ...record, data: { ...record.data, interactionCount: 7 } },
    },
  ]) {
    const f = fixture();
    f.receipt.mockResolvedValue({ data: changed, error: null });
    await expect(f.repo.append(operation)).rejects.toThrow();
  }
});
it("does not acknowledge provider failures or expose raw provider errors", async () => {
  const f = fixture();
  f.upsert.mockResolvedValue({ error: { message: "private-provider-detail" } });
  await expect(f.repo.append(operation)).rejects.toThrow(
    "Cloud progress unavailable; operation retained",
  );
  expect(f.receipt).not.toHaveBeenCalled();
});
it("validates queued payload identity and JSON without uploading malformed data", async () => {
  const f = fixture();
  await expect(
    f.repo.append({ ...operation, entityId: "DEU" }),
  ).rejects.toThrow(/identity/);
  await expect(
    f.repo.append({ ...operation, payload: { ...record, extra: undefined } }),
  ).rejects.toThrow(/Non-JSON/);
  expect(f.from).not.toHaveBeenCalled();
});
it("pages with explicit owner and rejects foreign or invalid cloud records", async () => {
  const f = fixture();
  await expect(f.repo.listPage("cursor")).resolves.toHaveLength(1);
  expect(f.eq).toHaveBeenCalledWith("owner_id", owner);
  expect(f.gt).toHaveBeenCalledWith("idempotency_key", "cursor");
  f.result.data = [{ ...row, owner_id: other }];
  await expect(f.repo.listPage()).rejects.toThrow(/scope/);
});

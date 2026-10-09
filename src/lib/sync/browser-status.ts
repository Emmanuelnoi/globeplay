import type { AccountClient } from "@/lib/auth/account";
import { openProgressDatabase } from "@/lib/storage/database";
import { createAccountStore } from "./account-store";
import { DeliveryError } from "./delivery-error";

export interface AccountSyncStatus {
  consent: boolean;
  pending: number;
  blocked: number;
  writesEnabled: false;
}

/** Local-only controls. No remote repository, RPC, cache download or guest adoption. */
export async function openBrowserSyncStatus(
  ownerId: string,
  client: AccountClient,
) {
  let disposed = false;
  async function guard() {
    if (disposed) throw new DeliveryError("auth");
    const { data, error } = await client.auth.getUser();
    if (disposed || error || data.user?.id !== ownerId)
      throw new DeliveryError("auth");
  }
  await guard();
  const db = await openProgressDatabase();
  // Auth events invalidate immediately; never call SDK methods inside its lock.
  const { data } = client.auth.onAuthStateChange((event) => {
    if (event !== "INITIAL_SESSION") disposed = true;
  });
  const close = () => {
    disposed = true;
    data.subscription.unsubscribe();
    db.close();
  };
  try {
    await guard();
    const store = createAccountStore(db, ownerId);
    async function status(): Promise<AccountSyncStatus> {
      await guard();
      const [consent, operations] = await Promise.all([
        store.readConsent(),
        store.list(),
      ]);
      await guard();
      return {
        consent,
        pending: operations.filter((op) => op.state === "pending").length,
        blocked: operations.filter((op) => op.state === "blocked").length,
        writesEnabled: false,
      };
    }
    return {
      close,
      status,
      async setConsent(enabled: boolean) {
        await guard();
        await store.setConsent(enabled);
        return status();
      },
    };
  } catch (error) {
    close();
    throw error;
  }
}
export type BrowserSyncStatus = Awaited<
  ReturnType<typeof openBrowserSyncStatus>
>;

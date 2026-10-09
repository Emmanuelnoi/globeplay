"use client";
import { useEffect, useState } from "react";
import { readAccount, type AccountClient } from "@/lib/auth/account";

export function useAccount() {
  const [retry, setRetry] = useState(0);
  const [state, setState] = useState<{
    status: "loading" | "disabled" | "ready" | "error";
    client: AccountClient | null;
    user: Awaited<ReturnType<typeof readAccount>>;
  }>({ status: "loading", client: null, user: null });
  useEffect(() => {
    let disposed = false;
    let revision = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let unsubscribe: (() => void) | undefined;
    void import("@/lib/auth/browser")
      .then(async ({ getBrowserAuthClient }) => {
        const client = getBrowserAuthClient();
        if (disposed) return;
        if (!client) {
          setState({ status: "disabled", client: null, user: null });
          return;
        }
        const refresh = async () => {
          const current = ++revision;
          try {
            const user = await readAccount(client);
            if (!disposed && current === revision)
              setState({ status: "ready", client, user });
          } catch {
            if (!disposed && current === revision)
              setState({ status: "error", client, user: null });
          }
        };
        const { data } = client.auth.onAuthStateChange((event) => {
          if (event === "INITIAL_SESSION") return;
          // Invalidate in-flight verification before deferring SDK calls.
          revision++;
          setState({ status: "loading", client, user: null });
          clearTimeout(timer);
          // Do not await another SDK auth method inside its auth-change lock.
          timer = setTimeout(() => {
            void refresh();
          }, 0);
        });
        unsubscribe = () => data.subscription.unsubscribe();
        await refresh();
      })
      .catch(() => {
        if (!disposed) setState({ status: "error", client: null, user: null });
      });
    return () => {
      disposed = true;
      clearTimeout(timer);
      unsubscribe?.();
    };
  }, [retry]);
  return { ...state, refresh: () => setRetry((value) => value + 1) };
}

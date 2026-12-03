"use client";

import { useEffect, useState } from "react";

/** Public capability only; never retain the endpoint's account identity. */
export function useRankingsAvailability() {
  const [available, setAvailable] = useState(false);
  useEffect(() => {
    let controller: AbortController | undefined;
    let disposed = false;
    const refresh = () => {
      controller?.abort();
      if (!navigator.onLine) return;
      controller = new AbortController();
      const signal = controller.signal;
      void import("@/lib/rankings/browser-competitive")
        .then(({ competitiveStatus }) => competitiveStatus(signal))
        .then((status) => {
          if (!disposed && !signal.aborted) setAvailable(status.rankings);
        })
        .catch(() => {
          // A network failure does not revoke a previously confirmed capability;
          // its public offline cache remains reachable in this mounted workspace.
        });
    };
    refresh();
    window.addEventListener("online", refresh);
    window.addEventListener("focus", refresh);
    return () => {
      disposed = true;
      controller?.abort();
      window.removeEventListener("online", refresh);
      window.removeEventListener("focus", refresh);
    };
  }, []);
  return available;
}

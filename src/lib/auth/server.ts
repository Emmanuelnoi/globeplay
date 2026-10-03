import "server-only";

import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { getAuthConfiguration } from "./config";
import type { Database } from "@/lib/sync/hosted-database.types";

/** Fresh request-scoped client. Server Components may read but cannot write cookies. */
export async function getServerAuthClient() {
  const configuration = getAuthConfiguration();
  if (!configuration) return null;
  const store = await cookies();
  return createServerClient<Database>(configuration.url, configuration.key, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (values) => {
        try {
          for (const { name, value, options } of values)
            store.set(name, value, options);
        } catch {
          // Read-only Server Component context; Proxy owns session refresh.
        }
      },
    },
  });
}

/** Revalidate at each protected operation; never authorize from getSession(). */
export async function getVerifiedUser() {
  const client = await getServerAuthClient();
  if (!client) return null;
  const { data, error } = await client.auth.getUser();
  return error ? null : data.user;
}

"use client";

import { createBrowserClient } from "@supabase/ssr";
import { getAuthConfiguration } from "./config";
import type { Database } from "@/lib/sync/hosted-database.types";

/** Lazily called by account UI, never during anonymous globe initialization. */
export function getBrowserAuthClient() {
  const configuration = getAuthConfiguration();
  if (!configuration) return null;
  return createBrowserClient<Database>(configuration.url, configuration.key, {
    auth: { flowType: "pkce", detectSessionInUrl: false },
    cookieOptions: {
      sameSite: "lax",
      secure: window.location.protocol === "https:",
    },
  });
}

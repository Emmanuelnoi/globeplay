import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getAuthConfiguration } from "./config";
import type { Database } from "@/lib/sync/hosted-database.types";

/** Keep refreshed cookies and SDK cache headers on the exact returned response. */
export function createRequestAuth(
  request: NextRequest,
  response: NextResponse,
) {
  const configuration = getAuthConfiguration();
  if (!configuration) return null;
  return createServerClient<Database>(configuration.url, configuration.key, {
    cookieOptions: {
      sameSite: "lax",
      secure: request.nextUrl.protocol === "https:",
    },
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (values, headers) => {
        for (const { name, value, options } of values) {
          request.cookies.set(name, value);
          response.cookies.set(name, value, options);
        }
        for (const [name, value] of Object.entries(headers))
          response.headers.set(name, value);
        response.headers.set("Cache-Control", "private, no-store");
      },
    },
  });
}

export async function refreshAuthSession(request: NextRequest) {
  const response = NextResponse.next();
  // Callback handles its own cookies. Anonymous users do not pay a network cost.
  if (
    request.nextUrl.pathname.startsWith("/auth/") ||
    !request.cookies
      .getAll()
      .some(({ name }) => /^sb-.+-auth-token(?:\.\d+)?$/.test(name))
  )
    return response;
  const client = createRequestAuth(request, response);
  if (!client) return response;
  response.headers.set("Cache-Control", "private, no-store");
  try {
    await client.auth.getClaims();
  } catch {
    // Temporary auth/network failures must not block anonymous/local gameplay.
    // Protected operations independently verify identity and fail closed.
  }
  // Forward updated request cookies to downstream Server Components too.
  const headers = new Headers(request.headers);
  headers.set("cookie", request.cookies.toString());
  const forwarded = NextResponse.next({ request: { headers } });
  for (const cookie of response.cookies.getAll()) forwarded.cookies.set(cookie);
  for (const [name, value] of response.headers)
    if (name !== "set-cookie") forwarded.headers.set(name, value);
  return forwarded;
}

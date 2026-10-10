import { NextResponse, type NextRequest } from "next/server";
import { createRequestAuth } from "@/lib/auth/request";
import {
  configuredCompetitiveFlags,
  probeCompetitiveCapabilities,
} from "@/lib/rankings/rankings-store.server";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const response = new NextResponse();
  const configured = configuredCompetitiveFlags();
  let signedIn = false;
  let capabilities = { daily: false, quiz: false, rankings: false };
  if (configured.daily || configured.quiz || configured.rankings) {
    try {
      capabilities = await probeCompetitiveCapabilities();
    } catch {
      capabilities = { daily: false, quiz: false, rankings: false };
    }
    if (
      request.cookies
        .getAll()
        .some(({ name }) => /^sb-.+-auth-token(?:\.\d+)?$/.test(name))
    ) {
      try {
        const client = createRequestAuth(request, response);
        const user = client ? await client.auth.getUser() : null;
        signedIn = Boolean(user && !user.error && user.data.user);
      } catch {
        signedIn = false;
      }
    }
  }
  const result = NextResponse.json({ ...capabilities, signedIn });
  for (const cookie of response.cookies.getAll()) result.cookies.set(cookie);
  result.headers.set("Cache-Control", "private, no-store");
  result.headers.set("Referrer-Policy", "no-referrer");
  result.headers.set("Vary", "Cookie");
  return result;
}

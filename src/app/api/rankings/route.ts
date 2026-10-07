import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createRequestAuth } from "@/lib/auth/request";
import { rankingQuerySchema } from "@/lib/rankings/contracts";
import { createRankingsStore } from "@/lib/rankings/rankings-store.server";

export const runtime = "nodejs";

function reply(status: number, body: unknown) {
  const response = NextResponse.json(body, { status });
  response.headers.set("Cache-Control", "private, no-store");
  response.headers.set("Referrer-Policy", "no-referrer");
  response.headers.set("Vary", "Cookie");
  return response;
}

export async function GET(request: NextRequest) {
  const allowed = new Set([
    "mode",
    "period",
    "date",
    "contentVersion",
    "generatorVersion",
    "scoringVersion",
    "limit",
  ]);
  if (
    [...request.nextUrl.searchParams.keys()].some(
      (key) =>
        !allowed.has(key) ||
        request.nextUrl.searchParams.getAll(key).length !== 1,
    )
  )
    return reply(400, { status: "error" });
  const query = rankingQuerySchema.safeParse({
    mode: request.nextUrl.searchParams.get("mode"),
    period: request.nextUrl.searchParams.get("period"),
    date: request.nextUrl.searchParams.get("date"),
    contentVersion: Number(request.nextUrl.searchParams.get("contentVersion")),
    generatorVersion: Number(
      request.nextUrl.searchParams.get("generatorVersion"),
    ),
    scoringVersion: Number(request.nextUrl.searchParams.get("scoringVersion")),
    limit: Number(request.nextUrl.searchParams.get("limit")),
  });
  if (!query.success) return reply(400, { status: "error" });
  const store = createRankingsStore();
  if (!store) return reply(503, { status: "unavailable" });

  let ownerId: string | null = null;
  const cookieResponse = new NextResponse();
  const withCookies = (response: NextResponse) => {
    for (const cookie of cookieResponse.cookies.getAll())
      response.cookies.set(cookie);
    for (const [name, value] of cookieResponse.headers)
      if (name !== "set-cookie") response.headers.set(name, value);
    return response;
  };
  if (
    request.cookies
      .getAll()
      .some(({ name }) => /^sb-.+-auth-token(?:\.\d+)?$/.test(name))
  ) {
    try {
      const client = createRequestAuth(request, cookieResponse);
      const user = client ? await client.auth.getUser() : null;
      if (user && !user.error && user.data.user)
        ownerId = z.uuid().parse(user.data.user.id).toLowerCase();
    } catch {
      ownerId = null;
    }
  }
  try {
    const snapshot = await store.read(query.data, ownerId);
    const response = reply(200, {
      status: "ready",
      snapshot,
      fetchedAt: new Date().toISOString(),
    });
    return withCookies(response);
  } catch {
    return withCookies(reply(500, { status: "error" }));
  }
}

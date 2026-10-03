import { NextResponse, type NextRequest } from "next/server";
import { createRequestAuth } from "@/lib/auth/request";
import { createModernProgressRepository } from "@/lib/sync/modern-repository";
import { z } from "zod";

/** Read the independent modern model; identity always comes from verified cookies. */
export async function GET(request: NextRequest) {
  const cookies = new NextResponse();
  const reply = (status: number, body: unknown) => {
    const response = NextResponse.json(body, { status });
    for (const cookie of cookies.cookies.getAll()) response.cookies.set(cookie);
    for (const [name, value] of cookies.headers)
      if (name !== "set-cookie") response.headers.set(name, value);
    response.headers.set("Cache-Control", "private, no-store");
    response.headers.set("Referrer-Policy", "no-referrer");
    response.headers.set("Vary", "Cookie");
    return response;
  };
  const query = request.nextUrl.searchParams;
  const entity = query.get("entity") ?? "quizzes";
  const after = query.get("after") ?? undefined;
  if (
    [...query.keys()].some((key) => key !== "entity" && key !== "after") ||
    query.getAll("entity").length > 1 ||
    query.getAll("after").length > 1 ||
    !["quizzes", "discoveries", "profile"].includes(entity) ||
    (after !== undefined &&
      (entity === "profile" ||
        !(
          entity === "discoveries" ? z.string().regex(/^[A-Z]{3}$/) : z.uuid()
        ).safeParse(after).success))
  )
    return reply(400, { message: "Choose a valid shared progress page." });
  const client = createRequestAuth(request, cookies);
  if (!client) return reply(503, { message: "Accounts are not configured." });
  try {
    const { data, error } = await client.auth.getUser();
    if (error || !data.user)
      return reply(401, { message: "Sign in to read your shared progress." });
    const reader = createModernProgressRepository(client, data.user.id);
    const page =
      entity === "quizzes"
        ? await reader.quizPage(after)
        : entity === "discoveries"
          ? await reader.discoveryPage(after)
          : { profile: await reader.profile() };
    return reply(200, {
      source: "globeplay-modern-v1",
      readOnly: true,
      ...page,
    });
  } catch {
    return reply(503, {
      message:
        "Shared progress is unavailable. Your local progress is unchanged.",
    });
  }
}

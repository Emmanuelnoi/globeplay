import { NextResponse, type NextRequest } from "next/server";
import { createRequestAuth } from "@/lib/auth/request";

export async function GET(request: NextRequest) {
  const failure = () =>
    NextResponse.redirect(new URL("/auth/error", request.url), {
      headers: {
        "Cache-Control": "private, no-store",
        "Referrer-Policy": "no-referrer",
      },
    });
  const codes = request.nextUrl.searchParams.getAll("code");
  if (
    codes.length !== 1 ||
    !codes[0] ||
    codes[0].length > 2048 ||
    request.nextUrl.searchParams.has("error") ||
    request.nextUrl.searchParams.has("access_token") ||
    request.nextUrl.searchParams.has("refresh_token")
  )
    return failure();
  // Fixed same-origin destination: never echo provider errors, tokens, or `next`.
  const destination =
    request.nextUrl.searchParams.get("intent") === "recovery"
      ? "/auth/password"
      : "/";
  const response = NextResponse.redirect(new URL(destination, request.url));
  response.headers.set("Cache-Control", "private, no-store");
  response.headers.set("Referrer-Policy", "no-referrer");
  const client = createRequestAuth(request, response);
  if (!client) return failure();
  try {
    const { error } = await client.auth.exchangeCodeForSession(codes[0]);
    if (error) return failure();
    return response;
  } catch {
    return failure();
  }
}

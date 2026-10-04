import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { createRequestAuth } from "@/lib/auth/request";
import { getAuthConfiguration } from "@/lib/auth/config";

/** Server-only opt-in. Never import this route or its admin client into browser code. */
function deletionConfiguration() {
  const config = getAuthConfiguration();
  const secret = process.env.SUPABASE_SECRET_KEY?.trim();
  if (
    process.env.GLOBEPLAY_ACCOUNT_DELETION_ENABLED !== "true" ||
    !config ||
    !secret ||
    !/^sb_secret_[A-Za-z0-9_-]+$/.test(secret)
  )
    return null;
  return { ...config, secret };
}
function response(status: number, body: unknown, cookies: NextResponse) {
  const reply = NextResponse.json(body, { status });
  for (const cookie of cookies.cookies.getAll()) reply.cookies.set(cookie);
  reply.headers.set("Cache-Control", "private, no-store");
  reply.headers.set("Referrer-Policy", "no-referrer");
  reply.headers.set("Vary", "Cookie");
  return reply;
}
export async function GET(request: NextRequest) {
  const cookies = new NextResponse();
  const client = createRequestAuth(request, cookies);
  if (!client) return response(503, { available: false }, cookies);
  try {
    const { data, error } = await client.auth.getUser();
    if (error || !data.user)
      return response(401, { available: false }, cookies);
    return response(
      200,
      {
        available: deletionConfiguration() !== null,
        scope: "shared-account",
        confirmation: "DELETE SHARED ACCOUNT",
        requiresPassword: true,
      },
      cookies,
    );
  } catch {
    return response(503, { available: false }, cookies);
  }
}
export async function POST(request: NextRequest) {
  const cookies = new NextResponse();
  const reply = (status: number, message: string) =>
    response(status, { ok: status === 200, message }, cookies);
  let origin = request.nextUrl.origin;
  const host = request.headers.get("host");
  try {
    if (host) {
      if (!/^[a-zA-Z0-9.:[\]-]+$/.test(host))
        return reply(403, "Use the account controls in GlobePlay.");
      origin = new URL(`${request.nextUrl.protocol}//${host}`).origin;
    }
  } catch {
    return reply(403, "Use the account controls in GlobePlay.");
  }
  if (request.headers.get("origin") !== origin)
    return reply(403, "Use the account controls in GlobePlay.");
  if (!request.headers.get("content-type")?.startsWith("application/json"))
    return reply(415, "Send a valid account request.");
  const config = deletionConfiguration();
  if (!config)
    return reply(
      503,
      "Shared-account deletion is not enabled on this installation.",
    );
  let input: { expectedUserId: string; confirmation: string; password: string };
  try {
    const reader = request.body?.getReader();
    if (!reader) throw new Error("No body");
    let text = "",
      size = 0;
    const decoder = new TextDecoder();
    try {
      while (true) {
        const part = await reader.read();
        if (part.done) break;
        size += part.value.byteLength;
        if (size > 4096) {
          await reader.cancel();
          return reply(413, "The account request is too large.");
        }
        text += decoder.decode(part.value, { stream: true });
      }
      text += decoder.decode();
    } finally {
      reader.releaseLock();
    }
    input = z
      .object({
        expectedUserId: z.uuid(),
        confirmation: z.literal("DELETE SHARED ACCOUNT"),
        password: z.string().min(1).max(1024),
      })
      .strict()
      .parse(JSON.parse(text));
  } catch {
    return reply(
      400,
      "Confirm the exact shared-account deletion and enter your password.",
    );
  }
  const client = createRequestAuth(request, cookies);
  if (!client) return reply(503, "Accounts are not configured.");
  try {
    const current = await client.auth.getUser();
    if (current.error || !current.data.user)
      return reply(401, "Sign in again before deleting your account.");
    const user = current.data.user;
    if (user.id !== input.expectedUserId)
      return reply(409, "Your account changed. Nothing was deleted.");
    if (!user.email)
      return reply(
        400,
        "Use password recovery to verify this account before deletion.",
      );
    const verifier = createClient(config.url, config.key, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    });
    const reauth = await verifier.auth.signInWithPassword({
      email: user.email,
      password: input.password,
    });
    if (reauth.error || reauth.data.user?.id !== user.id)
      return reply(401, "Password verification failed. Nothing was deleted.");
    // Reauthentication is isolated and must not leave a new durable login behind.
    await verifier.auth.signOut({ scope: "local" });
    // Recheck the cookie identity after reauthentication, before using admin authority.
    const latest = await client.auth.getUser();
    if (latest.error || latest.data.user?.id !== user.id)
      return reply(409, "Your account changed. Nothing was deleted.");
    const admin = createClient(config.url, config.secret, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    });
    const deleted = await admin.auth.admin.deleteUser(user.id);
    if (deleted.error)
      return reply(
        503,
        "Account deletion could not complete. Device progress has not been removed.",
      );
    // The Auth API applies the shared project's cascades. Never claim device deletion.
    await client.auth.signOut({ scope: "local" }).catch(() => undefined);
    return response(
      200,
      {
        ok: true,
        deletedOwnerId: user.id,
        message: "Shared account deleted. Device-local progress was kept.",
      },
      cookies,
    );
  } catch {
    return reply(
      503,
      "Account deletion could not complete. Device progress has not been removed.",
    );
  }
}

import { z } from "zod";
import { NextResponse, type NextRequest } from "next/server";
import { createRequestAuth } from "./request";
import {
  accountErrorMessage,
  displayNameSchema,
  newPasswordSchema,
} from "./account";

/** Request-scoped identity, same-origin POSTs, no shared client/session state. */
export async function mutateAccount(
  request: NextRequest,
  action: "display-name" | "password",
) {
  const cookies = new NextResponse();
  const reply = (status: number, message: string) => {
    const response = NextResponse.json(
      { ok: status === 200, message },
      { status },
    );
    for (const cookie of cookies.cookies.getAll()) response.cookies.set(cookie);
    for (const [name, value] of cookies.headers)
      if (name !== "set-cookie") response.headers.set(name, value);
    response.headers.set("Cache-Control", "private, no-store");
    return response;
  };
  // Next may normalize nextUrl to an internal localhost origin. Host remains
  // the browser's request authority; do not trust client-supplied forwarded hosts.
  const host = request.headers.get("host");
  let origin = request.nextUrl.origin;
  try {
    if (host) {
      if (!/^[a-zA-Z0-9.:[\]-]+$/.test(host))
        return reply(403, "This request must come from GlobePlay.");
      origin = new URL(`${request.nextUrl.protocol}//${host}`).origin;
    }
  } catch {
    return reply(403, "This request must come from GlobePlay.");
  }
  if (request.headers.get("origin") !== origin)
    return reply(403, "This request must come from GlobePlay.");
  if (!request.headers.get("content-type")?.startsWith("application/json"))
    return reply(415, "Send a valid account request.");
  let input: { expectedUserId: string; value: string };
  try {
    const reader = request.body?.getReader();
    if (!reader) return reply(400, "Check the account form and try again.");
    const decoder = new TextDecoder();
    let length = 0,
      text = "";
    try {
      while (true) {
        const part = await reader.read();
        if (part.done) break;
        length += part.value.byteLength;
        if (length > 4096) {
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
        expectedUserId: z.string().min(1).max(128),
        value:
          action === "display-name" ? displayNameSchema : newPasswordSchema,
      })
      .strict()
      .parse(JSON.parse(text));
  } catch {
    return reply(400, "Check the account form and try again.");
  }
  const client = createRequestAuth(request, cookies);
  if (!client)
    return reply(503, "Accounts are not configured on this installation.");
  try {
    const { data, error } = await client.auth.getUser();
    if (error || !data.user) return reply(401, "Sign in again before saving.");
    if (data.user.id !== input.expectedUserId)
      return reply(
        409,
        "Your account changed. Reopen the account connection before saving.",
      );
    const result = await client.auth.updateUser(
      action === "display-name"
        ? { data: { display_name: input.value } }
        : { password: input.value },
    );
    if (result.error) return reply(400, accountErrorMessage(result.error));
    return reply(
      200,
      action === "display-name" ? "Display name saved." : "Password updated.",
    );
  } catch {
    return reply(
      503,
      "Account connection is unavailable. Try again when connected.",
    );
  }
}

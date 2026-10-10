import { createHash } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createRequestAuth } from "@/lib/auth/request";
import { createDailyAcceptanceStore } from "@/lib/rankings/daily-store.server";
import {
  dailyActionSchema,
  advanceRankedDailyRun,
  rankedDailyRunView,
  type DailyRun,
} from "@/lib/rankings/daily-acceptance";

export const runtime = "nodejs";
const inputSchema = z.discriminatedUnion("operation", [
  z.strictObject({
    operation: z.literal("issue"),
    consent: z.literal(true),
    expectedUserId: z.uuid(),
  }),
  z.strictObject({ operation: z.literal("resume"), runId: z.uuid() }),
  z.strictObject({
    operation: z.literal("action"),
    runId: z.uuid(),
    expectedRevision: z.number().int().positive().max(2147483647),
    requestId: z.uuid(),
    action: dailyActionSchema,
  }),
]);

/** An explicit authenticated action, not a cloud-upload endpoint. It accepts
 * neither local checkpoints nor caller scores, dates, owners or timestamps.
 */
export async function POST(request: NextRequest) {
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
  let origin = request.nextUrl.origin;
  const host = request.headers.get("host");
  try {
    if (host) {
      if (!/^[a-zA-Z0-9.:[\]-]+$/.test(host)) throw new Error("Invalid host");
      origin = new URL(`${request.nextUrl.protocol}//${host}`).origin;
    }
  } catch {
    return reply(403, { message: "Use the Daily controls in GlobePlay." });
  }
  if (
    request.headers.get("origin") !== origin ||
    request.headers.get("sec-fetch-site") === "cross-site"
  )
    return reply(403, { message: "Use the Daily controls in GlobePlay." });
  if (request.nextUrl.search)
    return reply(400, { message: "Send a valid Daily action." });
  if (
    request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !==
    "application/json"
  )
    return reply(415, { message: "Send a JSON Daily action." });
  let input: z.infer<typeof inputSchema>;
  try {
    const reader = request.body?.getReader();
    if (!reader) throw new Error("Missing body");
    const decoder = new TextDecoder("utf-8", { fatal: true });
    let text = "",
      size = 0;
    try {
      while (true) {
        const part = await reader.read();
        if (part.done) break;
        size += part.value.byteLength;
        if (size > 2048) {
          await reader.cancel();
          return reply(413, { message: "The Daily action is too large." });
        }
        text += decoder.decode(part.value, { stream: true });
      }
      text += decoder.decode();
    } finally {
      reader.releaseLock();
    }
    input = inputSchema.parse(JSON.parse(text));
  } catch {
    return reply(400, { message: "Send a valid Daily action." });
  }
  try {
    const store = createDailyAcceptanceStore();
    if (!store)
      return reply(503, {
        message:
          "Competitive Daily is not enabled. Local practice is unchanged.",
      });
    const client = createRequestAuth(request, cookies);
    if (!client) return reply(503, { message: "Accounts are not configured." });
    const { data, error } = await client.auth.getUser();
    if (error || !data.user)
      return reply(401, { message: "Sign in to play competitive Daily." });
    const owner = z.uuid().parse(data.user.id).toLowerCase();
    if (
      input.operation === "issue" &&
      input.expectedUserId.toLowerCase() !== owner
    )
      return reply(403, { message: "Your signed-in account changed." });
    const publicReply = (run: DailyRun) => {
      if (
        run.ownerId !== owner ||
        (input.operation !== "issue" && run.id !== input.runId)
      )
        throw new Error("Unexpected run identity");
      return reply(200, {
        source: "server-daily-v1",
        run: rankedDailyRunView(run),
      });
    };
    if (input.operation === "issue")
      return publicReply(await store.issue(owner));
    const run = await store.read(owner, input.runId);
    if (!run || run.ownerId !== owner || run.id !== input.runId)
      return reply(404, { message: "This Daily run is unavailable." });
    if (input.operation === "resume") return publicReply(run);
    // Canonical parsed keys, owner/run/revision/action, not a client hash. The
    // request ID is its receipt key; altered payloads may never replay a receipt.
    const fingerprint = createHash("sha256")
      .update(JSON.stringify({ owner, ...input }))
      .digest("hex");
    const next =
      run.revision === input.expectedRevision
        ? advanceRankedDailyRun(run, owner, input.action)
        : { checkpoint: run.checkpoint, acceptance: null };
    if (!next)
      return reply(422, {
        message: "That action is not valid for the current Daily stage.",
      });
    // A stale retry still reaches the locked receipt lookup before revision or
    // expiry checks. A new stale request conflicts without changing progress.
    const committed = await store.commit({
      runId: input.runId,
      ownerId: owner,
      expectedRevision: input.expectedRevision,
      requestId: input.requestId,
      fingerprint,
      ...next,
    });
    if (committed.status === "ready") return publicReply(committed.run);
    const status =
      committed.status === "missing"
        ? 404
        : committed.status === "expired"
          ? 410
          : 409;
    return reply(status, {
      message:
        status === 410
          ? "This competitive run expired. Local practice is unchanged."
          : "This run changed or is unavailable. Resume before continuing.",
    });
  } catch {
    return reply(503, {
      message: "Competitive Daily is unavailable. Local practice is unchanged.",
    });
  }
}

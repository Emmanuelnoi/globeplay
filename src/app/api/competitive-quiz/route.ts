import { createHash } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createRequestAuth } from "@/lib/auth/request";
import { QUIZ_MODES } from "@/lib/quiz/contracts";
import {
  rankedQuizActionSchema,
  rankedQuizRunView,
  type RankedQuizRun,
} from "@/lib/rankings/quiz-acceptance";
import { createRankedQuizStore } from "@/lib/rankings/quiz-store.server";

export const runtime = "nodejs";

const inputSchema = z.discriminatedUnion("operation", [
  z.strictObject({
    operation: z.literal("issue"),
    mode: z.enum(QUIZ_MODES),
    consent: z.literal(true),
    expectedUserId: z.uuid(),
  }),
  z.strictObject({ operation: z.literal("resume"), runId: z.uuid() }),
  z.strictObject({
    operation: z.literal("action"),
    runId: z.uuid(),
    expectedRevision: z.number().int().positive().max(2_147_483_647),
    requestId: z.uuid(),
    action: rankedQuizActionSchema,
  }),
]);

function copyPrivateHeaders(response: NextResponse) {
  response.headers.set("Cache-Control", "private, no-store");
  response.headers.set("Referrer-Policy", "no-referrer");
  response.headers.set("Vary", "Cookie");
  return response;
}

async function readJson(request: NextRequest) {
  const reader = request.body?.getReader();
  if (!reader) throw new Error("Missing body");
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let text = "";
  let size = 0;
  try {
    while (true) {
      const part = await reader.read();
      if (part.done) break;
      size += part.value.byteLength;
      if (size > 2048) {
        await reader.cancel();
        return { oversized: true as const };
      }
      text += decoder.decode(part.value, { stream: true });
    }
    text += decoder.decode();
    return { oversized: false as const, value: JSON.parse(text) as unknown };
  } finally {
    reader.releaseLock();
  }
}

export async function POST(request: NextRequest) {
  const cookieResponse = new NextResponse();
  const reply = (status: number, body: unknown) => {
    const response = copyPrivateHeaders(NextResponse.json(body, { status }));
    for (const cookie of cookieResponse.cookies.getAll())
      response.cookies.set(cookie);
    for (const [name, value] of cookieResponse.headers)
      if (name !== "set-cookie") response.headers.set(name, value);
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
    return reply(403, { message: "Use the quiz controls in GlobePlay." });
  }
  if (
    request.headers.get("origin") !== origin ||
    request.headers.get("sec-fetch-site") === "cross-site"
  )
    return reply(403, { message: "Use the quiz controls in GlobePlay." });
  if (request.nextUrl.search)
    return reply(400, { message: "Send a valid competitive quiz action." });
  if (
    request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !==
    "application/json"
  )
    return reply(415, { message: "Send a JSON competitive quiz action." });

  let input: z.infer<typeof inputSchema>;
  try {
    const body = await readJson(request);
    if (body.oversized)
      return reply(413, { message: "The quiz action is too large." });
    input = inputSchema.parse(body.value);
  } catch {
    return reply(400, { message: "Send a valid competitive quiz action." });
  }

  try {
    const store = createRankedQuizStore();
    if (!store)
      return reply(503, {
        message: "Ranked quiz is not enabled. Local practice is unchanged.",
      });
    const client = createRequestAuth(request, cookieResponse);
    if (!client) return reply(503, { message: "Accounts are not configured." });
    const { data, error } = await client.auth.getUser();
    if (error || !data.user)
      return reply(401, { message: "Sign in to play a ranked quiz." });
    const ownerId = z.uuid().parse(data.user.id).toLowerCase();
    if (
      input.operation === "issue" &&
      input.expectedUserId.toLowerCase() !== ownerId
    )
      return reply(403, { message: "Your signed-in account changed." });

    const publicReply = (run: RankedQuizRun) => {
      if (
        run.ownerId !== ownerId ||
        (input.operation !== "issue" && run.id !== input.runId)
      )
        throw new Error("Unexpected run identity");
      return reply(200, {
        source: "server-quiz-v1",
        run: rankedQuizRunView(run),
      });
    };

    if (input.operation === "issue")
      return publicReply(await store.issue(ownerId, input.mode));
    if (input.operation === "resume") {
      const run = await store.read(ownerId, input.runId);
      return run
        ? publicReply(run)
        : reply(404, { message: "This ranked quiz is unavailable." });
    }

    const fingerprint = createHash("sha256")
      .update(JSON.stringify({ ownerId, ...input }))
      .digest("hex");
    const committed = await store.commit({
      ownerId,
      runId: input.runId,
      expectedRevision: input.expectedRevision,
      requestId: input.requestId,
      fingerprint,
      action: input.action,
    });
    if (committed.status === "ready") return publicReply(committed.run);
    if (committed.status === "missing")
      return reply(404, { message: "This ranked quiz is unavailable." });
    if (committed.status === "expired")
      return reply(410, {
        message: "This ranked quiz expired. Local practice is unchanged.",
      });
    if (committed.status === "invalid")
      return reply(422, { message: "That quiz action is not valid now." });
    return reply(409, {
      message: "This run changed. Resume before continuing.",
    });
  } catch {
    return reply(503, {
      message: "Ranked quiz is unavailable. Local practice is unchanged.",
    });
  }
}

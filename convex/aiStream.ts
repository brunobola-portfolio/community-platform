import { ConvexError } from "convex/values";
import { httpAction } from "./_generated/server";
import { StoppedError } from "./lib/aiChat/errors";
import { answerQuestion } from "./lib/aiChat/run";
import { corsHeaders, parseQuestion } from "./lib/aiChat/route";
import type { ChatEvent } from "./lib/aiChat/types";

/**
 * POST /assistant/chat: the answer as Server-Sent Events, one ChatEvent per
 * line. The session travels as `Authorization: Bearer`; without it the visitor
 * is anonymous. Limits and checks are the ones of the `ai.chat` action.
 */
export const chatStream = httpAction(async (ctx, request) => {
  const cors = corsHeaders(request.headers.get("Origin"), process.env.SITE_URL);
  if (!cors) return new Response("Origin not allowed", { status: 403 });
  const question = parseQuestion(await request.text());
  if (!question) return new Response("Invalid request", { status: 400, headers: cors });

  const { readable, writable } = new TransformStream<Uint8Array, Uint8Array>();
  const writer = writable.getWriter();
  const encoder = new TextEncoder();
  const stopped = new AbortController();
  // A failed write means the browser closed the connection: stop paying for the answer
  const send = (event: ChatEvent) => writer.write(encoder.encode(`data: ${JSON.stringify(event)}\n\n`)).catch(() => stopped.abort());
  request.signal?.addEventListener("abort", () => stopped.abort());

  const run = async () => {
    try {
      const answer = await answerQuestion(ctx, question, (event) => { void send(event); }, stopped.signal);
      await send({ type: "done", ...answer });
    } catch (error) {
      if (!(error instanceof StoppedError)) await send({ type: "error", token: error instanceof ConvexError ? String(error.data) : "ERR_GENERIC" });
    } finally {
      await writer.close().catch(() => undefined);
    }
  };
  void run();

  return new Response(readable, {
    headers: { ...cors, "Content-Type": "text/event-stream; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" },
  });
});

export const chatPreflight = httpAction(async (_ctx, request) => {
  const cors = corsHeaders(request.headers.get("Origin"), process.env.SITE_URL);
  return new Response(null, { status: cors ? 204 : 403, headers: cors ?? {} });
});

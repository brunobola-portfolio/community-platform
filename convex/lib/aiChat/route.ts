/** Request checks of the streaming route, apart from it so they can be tested. */

import type { HistoryTurn } from "./prompt";
import type { Question } from "./run";

const LOCAL = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;

function originOf(url: string | undefined): string | null {
  try {
    return url ? new URL(url).origin : null;
  } catch {
    return null;
  }
}

/** The same address with or without "www.": many servers answer on both without redirecting. */
function isSameSite(origin: string, site: string | null): boolean {
  return site !== null && origin.replace("://www.", "://") === site.replace("://www.", "://");
}

/**
 * CORS headers for a caller, or null to refuse it. Only the deployment's own
 * site may read the answers, with or without www; any localhost port may when SITE_URL is itself
 * local, i.e. on a development deployment. A request without Origin is not a
 * page on another site and falls under the same limits as the public action.
 */
export function corsHeaders(origin: string | null, siteUrl: string | undefined): Record<string, string> | null {
  const headers = { Vary: "Origin", "Access-Control-Allow-Methods": "POST, OPTIONS", "Access-Control-Allow-Headers": "Authorization, Content-Type", "Access-Control-Max-Age": "86400" };
  if (!origin) return headers;
  const site = originOf(siteUrl);
  const allowed = isSameSite(origin, site) || (LOCAL.test(origin) && (site === null || LOCAL.test(site)));
  return allowed ? { ...headers, "Access-Control-Allow-Origin": origin } : null;
}

const MAX_BODY_CHARS = 40_000;

function isTurn(value: unknown): value is HistoryTurn {
  const turn = value as Partial<HistoryTurn> | null;
  return typeof turn === "object" && turn !== null && (turn.role === "user" || turn.role === "model") && typeof turn.text === "string";
}

/** The body as a question, or null when it is not one. Unknown fields (a model name, say) are dropped here. */
export function parseQuestion(body: string): Question | null {
  if (body.length > MAX_BODY_CHARS) return null;
  let value: unknown;
  try {
    value = JSON.parse(body);
  } catch {
    return null;
  }
  if (typeof value !== "object" || value === null) return null;
  const { message, sessionId, history } = value as Record<string, unknown>;
  if (typeof message !== "string" || !message.trim()) return null;
  return {
    message,
    sessionId: typeof sessionId === "string" ? sessionId : undefined,
    history: Array.isArray(history) ? history.filter(isTurn) : undefined,
  };
}

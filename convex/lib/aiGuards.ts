/**
 * Limits, logging and error tokens every AI action shares. Kept apart from
 * aiShared.ts so the streaming route, which runs in Convex's default runtime,
 * does not load the Gemini SDK.
 */

import type { ActionCtx } from "../_generated/server";
import { internal } from "../_generated/api";
import { isModelNotFoundError } from "./aiDefaults";

export interface AiLogEntry {
  userId: string;
  action: string;
  feature: string;
  model: string;
  startedAt: number;
  classification?: string;
  costUsd?: number;
  /** Present means the call failed; the text is kept for the admin, never shown raw to visitors. */
  error?: string;
}

/** Writes one aiUsageLogs row; logging must never fail the AI call it describes. */
export async function logAiUsage(ctx: { runMutation: ActionCtx["runMutation"] }, e: AiLogEntry): Promise<void> {
  try {
    await ctx.runMutation(internal.aiLogs.log, {
      userId: e.userId,
      action: e.action,
      feature: e.feature,
      model: e.model,
      classification: e.classification,
      latencyMs: Date.now() - e.startedAt,
      success: e.error === undefined,
      errorMessage: e.error?.slice(0, 200),
      costUsd: e.costUsd,
    });
  } catch { /* ignore logging errors */ }
}

/**
 * Classify an upstream provider error into a stable ERR_* token. The client
 * maps these tokens to localized user-facing messages. Detailed error content
 * is intentionally never propagated beyond server logs.
 */
export function classifyProviderError(raw: string): string {
  const lower = raw.toLowerCase();
  if (lower.includes("resource_exhausted") || lower.includes("quota") || lower.includes("429")) {
    return "ERR_QUOTA";
  }
  if (lower.includes("limite de pedidos") || lower.includes("rate limit") || lower.includes("too many requests")) {
    return "ERR_RATE_LIMIT";
  }
  if (lower.includes("permission_denied") || lower.includes("api key") || lower.includes("401") || lower.includes("403")) {
    return "ERR_UNAVAILABLE";
  }
  if (
    lower.includes("unavailable") ||
    lower.includes("500") ||
    lower.includes("502") ||
    lower.includes("503") ||
    lower.includes("504") ||
    lower.includes("internal server error") ||
    lower.includes("timeout")
  ) {
    return "ERR_UNAVAILABLE";
  }
  // Retired/renamed model ids surface as 404 NOT_FOUND from the provider
  if (isModelNotFoundError(raw)) {
    return "ERR_UNAVAILABLE";
  }
  return "ERR_GENERIC";
}

/**
 * Two buckets for a public AI action: one for the caller (user id, or the
 * browser session id anonymous visitors send) and one global anonymous ceiling
 * keyed only by the action, so rotating session ids still meets a hard cap.
 */
export async function consumePublicBudget(
  ctx: { runMutation: ActionCtx["runMutation"] },
  key: string,
  userId: string | null,
  sessionId: string | undefined,
) {
  const caller = userId ?? (sessionId ? `session:${sessionId.slice(0, 64)}` : undefined);
  await ctx.runMutation(internal.lib.rateLimit.checkAndConsume, { key, userId: caller });
  if (!userId) {
    await ctx.runMutation(internal.lib.rateLimit.checkAndConsume, { key: `${key}:anonymous` });
  }
}

import { query } from "../_generated/server";
import { getAuthUserId } from "@convex-dev/auth/server";
import { getCurrentUser, isAdmin } from "./auth";
import { accessProblem } from "./permissions";

/**
 * Returns the current user id or null when the request is anonymous.
 * Used by public-facing actions (chat, tts, geoQuery) that must work for
 * unauthenticated visitors while still being able to attribute rate-limit
 * buckets and analytics to logged-in users when available.
 */
export const getOptionalAuth = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    return userId ?? null;
  },
});

/**
 * Admin guard for actions, which cannot read the account themselves. The same
 * rule as requireAdmin, a temporary password included.
 */
export const checkAdminAuth = query({
  args: {},
  handler: async (ctx) => {
    const user = await getCurrentUser(ctx);
    const problem = accessProblem(user, "admin");
    if (!user || problem) throw new Error(problem ?? "Autenticação necessária.");
    return user._id;
  },
});

/**
 * For actions any backoffice profile may use (AI drafts, image generation).
 * Throws like checkAdminAuth so callers handle both the same way.
 */
export const checkStaffAuth = query({
  args: {},
  handler: async (ctx) => {
    const user = await getCurrentUser(ctx);
    const problem = accessProblem(user, "any");
    if (!user || problem) throw new Error(problem ?? "Autenticação necessária.");
    return user._id;
  },
});

/** True for a signed-in admin, false otherwise; never throws. */
export const isAdminCaller = query({
  args: {},
  handler: async (ctx) => isAdmin(ctx),
});

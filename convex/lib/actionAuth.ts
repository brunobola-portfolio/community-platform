import { query } from "../_generated/server";
import { getAuthUserId } from "@convex-dev/auth/server";
import { getAccess, isAdmin } from "./auth";

/**
 * Query that checks if the current user is authenticated.
 * Used by actions (which can't directly access auth) via ctx.runQuery.
 */
export const checkAuth = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) {
      throw new Error("Autenticação necessária para esta ação.");
    }
    return userId;
  },
});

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
 * Query that checks if the current user is an authenticated admin.
 * Used by admin-only actions (generateImage, enhanceText) via ctx.runQuery.
 * Actions cannot access auth directly, so this bridges the gap.
 */
export const checkAdminAuth = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) {
      throw new Error("Autenticação necessária.");
    }
    if (!(await isAdmin(ctx))) {
      throw new Error("Acesso negado. Permissões de administrador necessárias.");
    }
    return userId;
  },
});

/**
 * For actions any backoffice profile may use (AI drafts, image generation).
 * Throws like checkAdminAuth so callers handle both the same way.
 */
export const checkStaffAuth = query({
  args: {},
  handler: async (ctx) => {
    const access = await getAccess(ctx, "any");
    if (!access) throw new Error("Acesso negado. O seu perfil não inclui esta área.");
    return access.userId;
  },
});

/** True for a signed-in admin, false otherwise; never throws. */
export const isAdminCaller = query({
  args: {},
  handler: async (ctx) => isAdmin(ctx),
});

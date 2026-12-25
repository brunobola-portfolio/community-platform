import { mutation, query } from "./_generated/server";
import { getCurrentUser } from "./lib/auth";
import { areasFor } from "./lib/permissions";

// Public "who am I" query for personalizing the member area.
// Returns null when unauthenticated so callers can render guest state.
export const me = query({
    args: {},
    handler: async (ctx) => {
        const user = await getCurrentUser(ctx);
        if (!user) return null;
        return {
            name: user.name ?? null,
            email: user.email ?? null,
            role: user.role ?? "user",
            profile: user.profile ?? null,
            areas: [...areasFor(user)],
            // Set only for staff limited to some clubs
            clubIds: user.role === "staff" ? user.clubIds ?? null : null,
            mustChangePassword: user.mustChangePassword ?? false,
            createdAt: user._creationTime,
        };
    },
});

const SEEN_EVERY_MS = 60 * 60 * 1000;

/**
 * "Último acesso" in the Acessos tab. The pages call it when they open; it
 * writes at most once an hour, because every query that reads the account
 * runs again when it changes.
 */
export const markSeen = mutation({
    args: {},
    handler: async (ctx) => {
        const user = await getCurrentUser(ctx);
        if (!user || Date.now() - (user.lastSeenAt ?? 0) < SEEN_EVERY_MS) return;
        await ctx.db.patch(user._id, { lastSeenAt: Date.now() });
    },
});

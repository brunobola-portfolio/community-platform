import { query, mutation } from "./_generated/server";
import { ConvexError, v } from "convex/values";
import { requireArea, getAccess } from "./lib/auth";
import { internal } from "./_generated/api";
import { validateEmail, validateMaxLength, validateRequired } from "./lib/validation";
import { notifyBoardOfContact } from "./lib/email/notify";

export const list = query({
    args: {},
    handler: async (ctx) => {
        if (!(await getAccess(ctx, "messages"))) return [];
        return await ctx.db
            .query("contactSubmissions")
            .withIndex("by_timestamp")
            .order("desc")
            .take(300);
    },
});

export const create = mutation({
    args: {
        name: v.string(),
        email: v.string(),
        subject: v.string(),
        message: v.string(),
    },
    handler: async (ctx, args) => {
        // Public mutation - no auth required, but validate inputs.
        // Rate limit keyed per submitted email so one spammer cannot exhaust
        // the shared anonymous bucket for every visitor
        await ctx.runMutation(internal.lib.rateLimit.checkAndConsume, {
            key: "contact:create",
            userId: args.email.trim().toLowerCase() || "anonymous",
        });
        // The email is attacker-supplied, so a global bucket caps total volume
        await ctx.runMutation(internal.lib.rateLimit.checkAndConsume, { key: "contact:create:global" });
        validateRequired(args, ["name", "email", "subject", "message"]);
        validateMaxLength(args.subject, "assunto", 200);
        validateMaxLength(args.email, "email", 254);

        if (!validateEmail(args.email)) {
            throw new ConvexError("Formato de email inválido.");
        }

        validateMaxLength(args.message, "mensagem", 5000);
        validateMaxLength(args.name, "nome", 200);

        const id = await ctx.db.insert("contactSubmissions", {
            ...args,
            timestamp: Date.now(),
            status: "pending",
        });
        await notifyBoardOfContact(ctx, id, { name: args.name.trim(), email: args.email.trim(), subject: args.subject.trim(), message: args.message.trim() });
        return id;
    },
});

export const updateStatus = mutation({
    args: {
        id: v.id("contactSubmissions"),
        status: v.union(v.literal("pending"), v.literal("replied"), v.literal("archived")),
    },
    handler: async (ctx, args) => {
        await requireArea(ctx, "messages");
        await ctx.db.patch(args.id, { status: args.status });
    },
});

export const remove = mutation({
    args: { id: v.id("contactSubmissions") },
    handler: async (ctx, args) => {
        await requireArea(ctx, "messages");
        await ctx.db.delete(args.id);
    },
});

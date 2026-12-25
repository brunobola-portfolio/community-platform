import { query, mutation } from "./_generated/server";
import { v } from "convex/values";
import { getCurrentUser, requireArea } from "./lib/auth";
import { cleanupStorageOnDelete, reconcileImageUpdate } from "./lib/cascade";
import { validateMaxLength } from "./lib/validation";
import { claimUpload, retainUrl } from "./lib/uploads";

export const list = query({
    args: { category: v.optional(v.string()) },
    handler: async (ctx, args) => {
        // Documents are the members' private archive: anonymous callers get nothing
        if (!(await getCurrentUser(ctx))) return [];
        const category = args.category;
        const docs = category
            ? await ctx.db
                .query("documents")
                .withIndex("by_category", (q) => q.eq("category", category))
                .collect()
            : await ctx.db.query("documents").collect();

        return Promise.all(
            docs.map(async (doc) => ({
                ...doc,
                url: doc.externalUrl || (doc.fileId ? await ctx.storage.getUrl(doc.fileId) : ""),
            }))
        );
    },
});

export const create = mutation({
    args: {
        title: v.string(),
        description: v.optional(v.string()),
        fileId: v.optional(v.id("_storage")),
        externalUrl: v.optional(v.string()),
        category: v.string(),
        date: v.optional(v.string()),
        size: v.optional(v.string()),
    },
    handler: async (ctx, args) => {
        await requireArea(ctx, "documents");
        validateMaxLength(args.title, "title", 200);
        if (args.description) validateMaxLength(args.description, "description", 2000);
        validateMaxLength(args.category, "category", 100);
        await claimUpload(ctx, args.fileId);
        await retainUrl(ctx, args.externalUrl);
        return await ctx.db.insert("documents", {
            ...args,
            uploadedAt: Date.now(),
        });
    },
});

export const update = mutation({
    args: {
        id: v.id("documents"),
        title: v.optional(v.string()),
        description: v.optional(v.string()),
        category: v.optional(v.string()),
        date: v.optional(v.string()),
        size: v.optional(v.string()),
        externalUrl: v.optional(v.string()),
        fileId: v.optional(v.id("_storage")),
    },
    handler: async (ctx, args) => {
        await requireArea(ctx, "documents");
        if (args.title) validateMaxLength(args.title, "title", 200);
        if (args.description) validateMaxLength(args.description, "description", 2000);
        if (args.category) validateMaxLength(args.category, "category", 100);
        const { id, ...updates } = args;
        // A new link replaces an uploaded file; keeping the file would only orphan it
        await reconcileImageUpdate(ctx, await ctx.db.get(id), updates, "fileId", "externalUrl");
        await ctx.db.patch(id, updates);
    },
});

export const remove = mutation({
    args: { id: v.id("documents") },
    handler: async (ctx, args) => {
        await requireArea(ctx, "documents");
        const doc = await ctx.db.get(args.id);
        if (doc) {
            await cleanupStorageOnDelete(ctx, doc, ["fileId"], ["externalUrl"]);
            await ctx.db.delete(args.id);
        }
    },
});

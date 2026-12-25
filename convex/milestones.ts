import { query, mutation } from "./_generated/server";
import { v } from "convex/values";
import { requireArea } from "./lib/auth";
import { cleanupStorageOnDelete, reconcileImageUpdate } from "./lib/cascade";
import { validateMaxLength, validateRequired } from "./lib/validation";
import { assertFreshUpload, retainUrl } from "./lib/uploads";

export const list = query({
    args: {},
    handler: async (ctx) => {
        const milestones = await ctx.db
            .query("milestones")
            .withIndex("by_order")
            .order("asc")
            .collect();

        return Promise.all(
            milestones.map(async (m) => ({
                ...m,
                imageUrl: m.image ? await ctx.storage.getUrl(m.image) : m.externalImage,
            }))
        );
    },
});

export const create = mutation({
    args: {
        year: v.number(),
        title: v.string(),
        description: v.string(),
        image: v.optional(v.id("_storage")),
        externalImage: v.optional(v.string()),
        order: v.number(),
    },
    handler: async (ctx, args) => {
        await requireArea(ctx, "people");
        validateRequired(args, ["title", "description"]);
        validateMaxLength(args.title, "título", 200);
        validateMaxLength(args.description, "descrição", 2000);
        await assertFreshUpload(ctx, args.image);
        await retainUrl(ctx, args.externalImage);
        return await ctx.db.insert("milestones", args);
    },
});

export const update = mutation({
    args: {
        id: v.id("milestones"),
        year: v.optional(v.number()),
        title: v.optional(v.string()),
        description: v.optional(v.string()),
        image: v.optional(v.id("_storage")),
        externalImage: v.optional(v.string()),
        order: v.optional(v.number()),
    },
    handler: async (ctx, args) => {
        await requireArea(ctx, "people");
        if (args.title !== undefined) validateMaxLength(args.title, "título", 200);
        if (args.description !== undefined) validateMaxLength(args.description, "descrição", 2000);
        const { id, ...updates } = args;
        await reconcileImageUpdate(ctx, await ctx.db.get(id), updates, "image", "externalImage");
        await ctx.db.patch(id, updates);
    },
});

export const remove = mutation({
    args: { id: v.id("milestones") },
    handler: async (ctx, args) => {
        await requireArea(ctx, "people");
        const milestone = await ctx.db.get(args.id);
        if (milestone) {
            await cleanupStorageOnDelete(ctx, milestone, ["image"], ["externalImage"]);
        }
        await ctx.db.delete(args.id);
    },
});

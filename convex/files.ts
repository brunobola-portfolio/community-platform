import { internalMutation, mutation } from "./_generated/server";
import { v } from "convex/values";
import { requireArea } from "./lib/auth";
import { assertFreshUpload, discardUnretained, registerUpload } from "./lib/uploads";

export const generateUploadUrl = mutation({
    args: {},
    handler: async (ctx) => {
        await requireArea(ctx, "any");
        return await ctx.storage.generateUploadUrl();
    },
});

// Resolve a freshly uploaded file to its public serving URL so admin forms
// can persist a plain string in the external* fields. The ledger remembers
// which file the URL is, so the file can go once no record uses it
export const getUrl = mutation({
    args: { storageId: v.id("_storage") },
    handler: async (ctx, args) => {
        await requireArea(ctx, "any");
        if (!(await ctx.db.system.get(args.storageId))) return null;
        // With refs 0, an old file that records already use would be swept as abandoned
        await assertFreshUpload(ctx, args.storageId);
        const url = await ctx.storage.getUrl(args.storageId);
        if (url) await registerUpload(ctx, args.storageId, url);
        return url;
    },
});

// Same ledger entry for images the AI generates straight into storage
export const registerGenerated = internalMutation({
    args: { storageId: v.id("_storage"), url: v.string() },
    handler: async (ctx, args) => {
        await registerUpload(ctx, args.storageId, args.url);
    },
});

// The browser re-optimises AI images and drops reference pictures as soon as they
// have served; waiting 48 h for the sweep would count them against storage meanwhile
export const discardUnsaved = mutation({
    args: { url: v.string() },
    handler: async (ctx, args) => {
        await requireArea(ctx, "any");
        return await discardUnretained(ctx, args.url);
    },
});

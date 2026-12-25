import { query, mutation, internalMutation, type QueryCtx, type MutationCtx } from "./_generated/server";
import { v, ConvexError } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import { requireArea } from "./lib/auth";
import { cascadeDeleteAlbum, cleanupStorageOnDelete, reconcileImageUpdate } from "./lib/cascade";
import { validateRequired, validateMaxLength } from "./lib/validation";
import { claimUpload, releaseFiles, retainUrl } from "./lib/uploads";

type Ctx = QueryCtx | MutationCtx;

async function imageUrl(ctx: Ctx, img: Doc<"galleryImages">): Promise<string | null> {
    return img.storageId ? await ctx.storage.getUrl(img.storageId) : (img.externalUrl ?? null);
}

// Cover precedence: a photo of the album chosen in the manager, then an
// uploaded cover, then an external URL
async function resolveCover(ctx: Ctx, album: Doc<"albums">): Promise<string | null | undefined> {
    if (album.coverImageId) {
        const img = await ctx.db.get(album.coverImageId);
        if (img) return imageUrl(ctx, img);
    }
    if (album.coverId) return ctx.storage.getUrl(album.coverId);
    return album.externalCover;
}

// Legacy rows have no order; keep upload chronology for them
function sortImages(images: Doc<"galleryImages">[]): Doc<"galleryImages">[] {
    return [...images].sort((a, b) => (a.order ?? a.uploadedAt) - (b.order ?? b.uploadedAt));
}

async function albumImages(ctx: Ctx, albumId: Id<"albums">): Promise<Doc<"galleryImages">[]> {
    const images = await ctx.db
        .query("galleryImages")
        .withIndex("by_album", (q) => q.eq("albumId", albumId))
        .collect();
    return sortImages(images);
}

// Keeps the denormalized count in step with the rows; counting from the index
// instead of incrementing means a failed write or manual edit cannot leave it drifting
async function syncPhotoCount(ctx: MutationCtx, albumId: Id<"albums">) {
    const count = (await albumImages(ctx, albumId)).length;
    await ctx.db.patch(albumId, { photoCount: count });
}

async function countPhotos(ctx: Ctx, album: Doc<"albums">): Promise<number> {
    if (album.photoCount !== undefined) return album.photoCount;
    const images = await ctx.db
        .query("galleryImages")
        .withIndex("by_album", (q) => q.eq("albumId", album._id))
        .collect();
    return images.length;
}

export const listSummary = query({
    args: {},
    handler: async (ctx) => {
        const albums = await ctx.db.query("albums").order("desc").collect();

        // The stored count keeps the public subscription from reading every photo row;
        // albums written before it existed fall back to an indexed count
        return Promise.all(
            albums.map(async (a) => ({
                ...a,
                coverUrl: await resolveCover(ctx, a),
                photoCount: await countPhotos(ctx, a),
            }))
        );
    },
});

export const getWithImages = query({
    args: { id: v.id("albums") },
    handler: async (ctx, args) => {
        const album = await ctx.db.get(args.id);
        if (!album) return null;

        const images = await albumImages(ctx, args.id);
        const imagesWithUrls = await Promise.all(
            images.map(async (img) => ({ ...img, url: await imageUrl(ctx, img) }))
        );

        return {
            ...album,
            coverUrl: await resolveCover(ctx, album),
            images: imagesWithUrls,
            photos: imagesWithUrls.map((i) => i.url).filter((u): u is string => u !== null),
        };
    },
});

export const create = mutation({
    args: {
        title: v.string(),
        date: v.string(),
        coverId: v.optional(v.id("_storage")),
        externalCover: v.optional(v.string()),
        description: v.optional(v.string()),
    },
    handler: async (ctx, args) => {
        await requireArea(ctx, "gallery");
        validateRequired(args, ["title", "date"]);
        validateMaxLength(args.title, "title", 200);
        if (args.description) validateMaxLength(args.description, "description", 2000);
        await claimUpload(ctx, args.coverId);
        await retainUrl(ctx, args.externalCover);
        return await ctx.db.insert("albums", { ...args, photoCount: 0 });
    },
});

export const addImage = mutation({
    args: {
        albumId: v.id("albums"),
        storageId: v.optional(v.id("_storage")),
        externalUrl: v.optional(v.string()),
        caption: v.optional(v.string()),
    },
    handler: async (ctx, args) => {
        await requireArea(ctx, "gallery");
        if (args.caption) validateMaxLength(args.caption, "caption", 500);
        if (args.externalUrl) validateMaxLength(args.externalUrl, "foto", 2000);
        if (!args.storageId && !args.externalUrl) throw new ConvexError("Foto sem ficheiro nem URL.");
        if (!(await ctx.db.get(args.albumId))) throw new ConvexError("Álbum não encontrado.");
        await claimUpload(ctx, args.storageId);
        await retainUrl(ctx, args.externalUrl);
        const existing = await albumImages(ctx, args.albumId);
        const last = existing[existing.length - 1];
        const order = last ? (last.order ?? last.uploadedAt) + 1 : 0;
        const id = await ctx.db.insert("galleryImages", { ...args, order, uploadedAt: Date.now() });
        await syncPhotoCount(ctx, args.albumId);
        return id;
    },
});

export const updateImage = mutation({
    args: { id: v.id("galleryImages"), caption: v.optional(v.string()) },
    handler: async (ctx, args) => {
        await requireArea(ctx, "gallery");
        if (args.caption) validateMaxLength(args.caption, "caption", 500);
        await ctx.db.patch(args.id, { caption: args.caption?.trim() || undefined });
    },
});

export const removeImage = mutation({
    args: { id: v.id("galleryImages") },
    handler: async (ctx, args) => {
        await requireArea(ctx, "gallery");
        const img = await ctx.db.get(args.id);
        if (!img) return;
        await cleanupStorageOnDelete(ctx, img, ["storageId"], ["externalUrl"]);
        const album = await ctx.db.get(img.albumId);
        if (album?.coverImageId === args.id) await ctx.db.patch(album._id, { coverImageId: undefined });
        await ctx.db.delete(args.id);
        if (album) await syncPhotoCount(ctx, album._id);
    },
});

// Persist a full ordering from the manager (drag/arrow moves send the whole list)
export const reorderImages = mutation({
    args: { albumId: v.id("albums"), ids: v.array(v.id("galleryImages")) },
    handler: async (ctx, args) => {
        await requireArea(ctx, "gallery");
        const images = await albumImages(ctx, args.albumId);
        const allowed = new Set(images.map((i) => String(i._id)));
        let position = 0;
        for (const id of args.ids) {
            if (!allowed.has(String(id))) continue;
            await ctx.db.patch(id, { order: position });
            position += 1;
        }
    },
});

export const setCoverImage = mutation({
    args: { albumId: v.id("albums"), imageId: v.union(v.id("galleryImages"), v.null()) },
    handler: async (ctx, args) => {
        await requireArea(ctx, "gallery");
        if (args.imageId) {
            const img = await ctx.db.get(args.imageId);
            if (!img || img.albumId !== args.albumId) throw new ConvexError("A foto não pertence a este álbum.");
        }
        await ctx.db.patch(args.albumId, { coverImageId: args.imageId ?? undefined });
    },
});

// Replace an album's photo set with a list of URLs (seed and legacy admin
// form). Existing entries are matched by their resolved display URL: kept
// when still listed, deleted (with storage cleanup) when removed; new URLs
// are inserted as external images.
export const setImages = mutation({
    args: {
        albumId: v.id("albums"),
        photos: v.array(v.string()),
    },
    handler: async (ctx, args) => {
        await requireArea(ctx, "gallery");
        for (const url of args.photos) validateMaxLength(url, "foto", 2000);

        const existing = await albumImages(ctx, args.albumId);
        const withUrls = await Promise.all(existing.map(async (img) => ({ img, url: await imageUrl(ctx, img) })));

        const wanted = new Set(args.photos.filter(Boolean));
        // Taken out one by one, so a repeated photo keeps only its first entry
        const removed = withUrls.filter(({ url }) => !(url && wanted.delete(url))).map(({ img }) => img);
        for (const url of wanted) await retainUrl(ctx, url);
        await releaseFiles(ctx, {
            storageIds: removed.map((img) => img.storageId),
            urls: removed.map((img) => img.externalUrl),
            leaving: removed.map((img) => img._id),
            staying: [...wanted],
        });
        for (const img of removed) {
            await ctx.db.delete(img._id);
            const album = await ctx.db.get(args.albumId);
            if (album?.coverImageId === img._id) await ctx.db.patch(args.albumId, { coverImageId: undefined });
        }
        let order = existing.length;
        for (const url of wanted) {
            await ctx.db.insert("galleryImages", { albumId: args.albumId, externalUrl: url, order, uploadedAt: Date.now() });
            order += 1;
        }
        await syncPhotoCount(ctx, args.albumId);
    },
});

export const update = mutation({
    args: {
        id: v.id("albums"),
        title: v.optional(v.string()),
        date: v.optional(v.string()),
        coverId: v.optional(v.id("_storage")),
        externalCover: v.optional(v.string()),
        description: v.optional(v.string()),
    },
    handler: async (ctx, args) => {
        await requireArea(ctx, "gallery");
        if (args.title) validateMaxLength(args.title, "title", 200);
        if (args.description) validateMaxLength(args.description, "description", 2000);
        const { id, ...updates } = args;
        const existing = await ctx.db.get(id);
        // A photo picked as cover in the manager outranks both cover fields, so a cover set
        // in the form has to release that pick or the save would not show
        const coverChanged = (updates.externalCover !== undefined && updates.externalCover !== existing?.externalCover)
            || (updates.coverId !== undefined && updates.coverId !== existing?.coverId);
        await reconcileImageUpdate(ctx, existing, updates, "coverId", "externalCover");
        await ctx.db.patch(id, coverChanged ? { ...updates, coverImageId: undefined } : updates);
    },
});

export const remove = mutation({
    args: { id: v.id("albums") },
    handler: async (ctx, args) => {
        await requireArea(ctx, "gallery");
        await cascadeDeleteAlbum(ctx, args.id);
    },
});

// Run once after deploying the photoCount field; listSummary works without it
// through its fallback, this only removes the per-album count from the read path
export const backfillPhotoCounts = internalMutation({
    args: {},
    handler: async (ctx) => {
        const albums = await ctx.db.query("albums").collect();
        for (const album of albums) await syncPhotoCount(ctx, album._id);
        return albums.length;
    },
});

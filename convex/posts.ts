import { query, mutation } from "./_generated/server";
import { v } from "convex/values";
import { requireArea, getAccess } from "./lib/auth";
import { internal } from "./_generated/api";
import { cleanupStorageOnDelete, reconcileImageUpdate } from "./lib/cascade";
import { assertCategoryExists, assertUniqueSlug, uniqueSlug, validateMaxLength, validateRequired, sanitizeContentServer } from "./lib/validation";
import { assertFreshUpload, retainUrl } from "./lib/uploads";
import { toExcerpt } from "./lib/text";

export const list = query({
    args: {
        categoryId: v.optional(v.string())
    },
    handler: async (ctx, args) => {
        let posts;

        if (args.categoryId) {
            // Use by_category index which includes date for ordering
            posts = await ctx.db
                .query("posts")
                .withIndex("by_category", (q) => q.eq("categoryId", args.categoryId!))
                .order("desc")
                .take(200);
        } else {
            posts = await ctx.db
                .query("posts")
                .withIndex("by_published", (q) => q.eq("published", true))
                .order("desc")
                .take(200);
        }

        // The category index carries no published component, so that branch
        // still filters in JS; the default branch comes back published already
        const published = posts.filter(p => p.published === true);

        return Promise.all(
            published.map(async (post) => ({
                ...post,
                coverImageUrl: post.coverImage ? await ctx.storage.getUrl(post.coverImage) : post.externalImage,
            }))
        );
    },
});

export const listSummary = query({
    args: { categoryId: v.optional(v.string()) },
    handler: async (ctx, args) => {
        let posts;

        if (args.categoryId) {
            posts = await ctx.db
                .query("posts")
                .withIndex("by_category", (q) => q.eq("categoryId", args.categoryId!))
                .order("desc")
                .take(200);
        } else {
            posts = await ctx.db
                .query("posts")
                .withIndex("by_published", (q) => q.eq("published", true))
                .order("desc")
                .take(200);
        }

        const published = posts.filter(p => p.published === true);

        return Promise.all(
            published.map(async (post) => {
                const { content: _content, ...rest } = post;
                return {
                    ...rest,
                    coverImageUrl: post.coverImage ? await ctx.storage.getUrl(post.coverImage) : post.externalImage,
                };
            })
        );
    },
});

// Admin listing including drafts. Returns null for non-admins so the
// reactive client can fall back to the public list without errors.
export const listAll = query({
    args: {},
    handler: async (ctx) => {
        const admin = (await getAccess(ctx, "news")) !== null;
        if (!admin) return null;

        const posts = await ctx.db
            .query("posts")
            .withIndex("by_date")
            .order("desc")
            .take(500);

        return Promise.all(
            posts.map(async (post) => ({
                ...post,
                coverImageUrl: post.coverImage ? await ctx.storage.getUrl(post.coverImage) : post.externalImage,
            }))
        );
    },
});

// Full post fetched on demand by the article page; the site-wide list
// subscription only carries summaries
export const getBySlug = query({
    args: { slug: v.string() },
    handler: async (ctx, args) => {
        const post = await ctx.db
            .query("posts")
            .withIndex("by_slug", (q) => q.eq("slug", args.slug))
            .first();
        if (!post) return null;
        if (!post.published) {
            const admin = (await getAccess(ctx, "news")) !== null;
            if (!admin) return null;
        }
        return {
            ...post,
            coverImageUrl: post.coverImage ? await ctx.storage.getUrl(post.coverImage) : post.externalImage,
        };
    },
});

export const getById = query({
    args: { id: v.id("posts") },
    handler: async (ctx, args) => {
        const post = await ctx.db.get(args.id);
        if (!post) return null;

        // Protect unpublished content from non-admin users
        if (post.published !== true) {
            try {
                const admin = (await getAccess(ctx, "news")) !== null;
                if (!admin) return null;
            } catch {
                return null;
            }
        }

        return {
            ...post,
            coverImageUrl: post.coverImage ? await ctx.storage.getUrl(post.coverImage) : post.externalImage,
        };
    },
});

export const create = mutation({
    args: {
        title: v.string(),
        excerpt: v.string(),
        content: v.string(),
        author: v.string(),
        authorRole: v.optional(v.string()),
        authorAvatar: v.optional(v.string()),
        date: v.string(),
        readTime: v.optional(v.string()),
        tags: v.optional(v.array(v.string())),
        categoryId: v.string(),
        slug: v.string(),
        coverImage: v.optional(v.id("_storage")),
        externalImage: v.optional(v.string()),
        published: v.boolean(),
    },
    handler: async (ctx, args) => {
        const { userId } = await requireArea(ctx, "news");
        validateRequired(args, ["title", "excerpt", "content", "author"]);
        await ctx.runMutation(internal.lib.rateLimit.checkAndConsume, {
            key: "content:create",
            userId,
        });
        validateMaxLength(args.title, "título", 200);
        validateMaxLength(args.content, "conteúdo", 100000);

        if (args.categoryId) {
            await assertCategoryExists(ctx, args.categoryId);
        }

        // Sanitize HTML content (defense-in-depth)
        const sanitizedContent = sanitizeContentServer(args.content);

        // A slug derived from the title collides when a post is duplicated; suffix it
        const slug = await uniqueSlug(ctx, "posts", args.slug);

        await assertFreshUpload(ctx, args.coverImage);
        await retainUrl(ctx, args.externalImage);
        return await ctx.db.insert("posts", { ...args, slug, content: sanitizedContent });
    },
});

export const update = mutation({
    args: {
        id: v.id("posts"),
        title: v.optional(v.string()),
        excerpt: v.optional(v.string()),
        content: v.optional(v.string()),
        author: v.optional(v.string()),
        authorRole: v.optional(v.string()),
        authorAvatar: v.optional(v.string()),
        date: v.optional(v.string()),
        readTime: v.optional(v.string()),
        tags: v.optional(v.array(v.string())),
        categoryId: v.optional(v.string()),
        slug: v.optional(v.string()),
        coverImage: v.optional(v.id("_storage")),
        externalImage: v.optional(v.string()),
        published: v.optional(v.boolean()),
    },
    handler: async (ctx, args) => {
        const { userId } = await requireArea(ctx, "news");
        await ctx.runMutation(internal.lib.rateLimit.checkAndConsume, {
            key: "content:update",
            userId,
        });
        if (args.slug) {
            await assertUniqueSlug(ctx, "posts", args.slug, args.id);
        }
        if (args.title !== undefined) validateMaxLength(args.title, "título", 200);
        if (args.content !== undefined) validateMaxLength(args.content, "conteúdo", 100000);
        const { id, ...updates } = args;
        const current = await ctx.db.get(id);
        // Only a changed category is checked: legacy rows may reference a slug or name
        // that no longer exists, and they must stay editable
        if (args.categoryId && args.categoryId !== current?.categoryId) {
            await assertCategoryExists(ctx, args.categoryId);
        }
        // Sanitize HTML content if provided (defense-in-depth)
        if (updates.content !== undefined) {
            updates.content = sanitizeContentServer(updates.content);
            // An excerpt the form echoes back unchanged would leave the public list
            // showing the old text; one the admin actually edited is kept
            if (current && (updates.excerpt === undefined || updates.excerpt === current.excerpt)) {
                updates.excerpt = toExcerpt(updates.content) || current.excerpt;
            }
        }
        await reconcileImageUpdate(ctx, current, updates, "coverImage", "externalImage");
        await ctx.db.patch(id, updates);
    },
});

export const remove = mutation({
    args: { id: v.id("posts") },
    handler: async (ctx, args) => {
        await requireArea(ctx, "news");
        const doc = await ctx.db.get(args.id);
        if (doc) {
            await cleanupStorageOnDelete(ctx, doc, ["coverImage"], ["externalImage"]);
            await ctx.db.delete(args.id);
        }
    },
});

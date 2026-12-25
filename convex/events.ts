import { query, mutation } from "./_generated/server";
import { v } from "convex/values";
import { assertClubScope, eventsOfClubs, getAccess, getEventAccess, requireArea, requireEventAccess } from "./lib/auth";
import type { Doc } from "./_generated/dataModel";
import { internal } from "./_generated/api";
import { cascadeDeleteEvent, reconcileImageUpdate } from "./lib/cascade";
import { assertCategoryExists, assertUniqueSlug, uniqueSlug, validateMaxLength, validateRequired, sanitizeContentServer } from "./lib/validation";
// Rich-text descriptions are the largest field on the table and every visitor
// subscribes to the whole list, so the public query ships a plain-text excerpt
// and the detail view loads the body on demand through getById.
import { toExcerpt } from "./lib/text";
import { claimUpload, retainUrl } from "./lib/uploads";
import { isDrawDone, normalizeRegistrationSettings } from "./lib/registrationRules";

export const list = query({
    args: {},
    handler: async (ctx) => {
        const published = await ctx.db
            .query("events")
            .withIndex("by_status", (q) => q.eq("status", "published"))
            .order("desc")
            .take(200);

        return Promise.all(
            published.map(async (event) => ({
                ...event,
                imageUrl: event.image ? await ctx.storage.getUrl(event.image) : event.externalImage,
            }))
        );
    },
});

// Public listing without the rich-text body. Same shape as `list` otherwise,
// so the client can keep one mapping for both subscriptions.
export const listSummary = query({
    args: {},
    handler: async (ctx) => {
        const published = await ctx.db
            .query("events")
            .withIndex("by_status", (q) => q.eq("status", "published"))
            .order("desc")
            .take(200);

        return Promise.all(
            published.map(async (event) => {
                const { description, ...rest } = event;
                return {
                    ...rest,
                    excerpt: toExcerpt(description),
                    drawDone: await isDrawDone(ctx, event),
                    imageUrl: event.image ? await ctx.storage.getUrl(event.image) : event.externalImage,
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
        const access = await getAccess(ctx, "events");
        if (!access) return null;

        const visible = access.clubIds === undefined
            ? await ctx.db.query("events").withIndex("by_date").order("desc").take(500)
            : await eventsOfClubs(ctx, access.clubIds);

        return Promise.all(
            visible.map(async (event) => ({
                ...event,
                drawDone: await isDrawDone(ctx, event),
                imageUrl: event.image ? await ctx.storage.getUrl(event.image) : event.externalImage,
            }))
        );
    },
});

export const getById = query({
    args: { id: v.id("events") },
    handler: async (ctx, args) => {
        const event = await ctx.db.get(args.id);
        if (!event) return null;

        // Protect unpublished content from non-admin users
        if (event.status !== "published") {
            try {
                const admin = (await getEventAccess(ctx, args.id)) !== null;
                if (!admin) return null;
            } catch {
                return null;
            }
        }

        return {
            ...event,
            imageUrl: event.image ? await ctx.storage.getUrl(event.image) : event.externalImage,
        };
    },
});

export const create = mutation({
    args: {
        title: v.string(),
        description: v.string(),
        date: v.string(),
        location: v.string(),
        categoryId: v.string(),
        slug: v.string(),
        image: v.optional(v.id("_storage")), // Uploaded file
        externalImage: v.optional(v.string()), // OR external URL
        status: v.union(v.literal("published"), v.literal("draft")),
        isHighlight: v.optional(v.boolean()),
        isTournament: v.optional(v.boolean()),
        tournamentType: v.optional(v.string()),
        entryPrice: v.optional(v.number()),
        maxParticipants: v.optional(v.number()),
        currentParticipants: v.optional(v.number()),
        registrationOpen: v.optional(v.boolean()),
        allowGuestRegistration: v.optional(v.boolean()),
        teamSize: v.optional(v.number()),
        registrationDeadline: v.optional(v.string()),
        clubId: v.optional(v.id("clubs")),
        registrationFields: v.optional(v.array(v.object({
            id: v.string(),
            label: v.string(),
            type: v.string(),
            required: v.boolean(),
            placeholder: v.optional(v.string()),
        }))),
    },
    handler: async (ctx, args) => {
        const access = await requireArea(ctx, "events");
        const { userId } = access;
        assertClubScope(access, args.clubId);
        validateRequired(args, ["title", "description", "location", "date"]);
        await ctx.runMutation(internal.lib.rateLimit.checkAndConsume, {
            key: "content:create",
            userId,
        });
        const slug = await uniqueSlug(ctx, "events", args.slug);
        validateMaxLength(args.title, "título", 200);
        validateMaxLength(args.description, "descrição", 10000);

        if (args.categoryId) {
            await assertCategoryExists(ctx, args.categoryId);
        }

        // Sanitize HTML description (defense-in-depth)
        const sanitizedDescription = sanitizeContentServer(args.description);

        await claimUpload(ctx, args.image);
        await retainUrl(ctx, args.externalImage);
        const eventId = await ctx.db.insert("events", { ...args, ...normalizeRegistrationSettings(args), slug, description: sanitizedDescription });
        return eventId;
    },
});

export const update = mutation({
    args: {
        id: v.id("events"),
        title: v.optional(v.string()),
        description: v.optional(v.string()),
        date: v.optional(v.string()),
        location: v.optional(v.string()),
        categoryId: v.optional(v.string()),
        slug: v.optional(v.string()),
        image: v.optional(v.id("_storage")),
        externalImage: v.optional(v.string()),
        status: v.optional(v.union(v.literal("published"), v.literal("draft"))),
        isHighlight: v.optional(v.boolean()),
        isTournament: v.optional(v.boolean()),
        tournamentType: v.optional(v.string()),
        entryPrice: v.optional(v.number()),
        maxParticipants: v.optional(v.number()),
        currentParticipants: v.optional(v.number()),
        registrationOpen: v.optional(v.boolean()),
        allowGuestRegistration: v.optional(v.boolean()),
        teamSize: v.optional(v.number()),
        registrationDeadline: v.optional(v.string()),
        // null takes the event out of its club
        clubId: v.optional(v.union(v.id("clubs"), v.null())),
        registrationFields: v.optional(v.array(v.object({
            id: v.string(),
            label: v.string(),
            type: v.string(),
            required: v.boolean(),
            placeholder: v.optional(v.string()),
        }))),
    },
    handler: async (ctx, args) => {
        const access = await requireEventAccess(ctx, args.id);
        const { userId } = access;
        if (args.clubId !== undefined) assertClubScope(access, args.clubId ?? undefined);
        await ctx.runMutation(internal.lib.rateLimit.checkAndConsume, {
            key: "content:update",
            userId,
        });
        if (args.slug) {
            await assertUniqueSlug(ctx, "events", args.slug, args.id);
        }
        if (args.title !== undefined) validateMaxLength(args.title, "título", 200);
        if (args.description !== undefined) validateMaxLength(args.description, "descrição", 10000);
        const { id, clubId, ...fields } = args;
        const updates: Partial<Doc<"events">> = { ...fields, ...(clubId !== undefined ? { clubId: clubId ?? undefined } : {}) };
        const current = await ctx.db.get(id);
        // Only a changed category is checked: legacy rows may reference a slug or name
        // that no longer exists, and they must stay editable
        if (args.categoryId && args.categoryId !== current?.categoryId) {
            await assertCategoryExists(ctx, args.categoryId);
        }
        // The edit form sends 0 for "no limit"; unset is how the schema says that
        if (updates.maxParticipants !== undefined && updates.maxParticipants <= 0) {
            updates.maxParticipants = undefined;
        }
        // "" and 1 arrive from the form to clear the deadline and the team size
        Object.assign(updates, normalizeRegistrationSettings(updates));
        // Sanitize HTML description if provided (defense-in-depth)
        if (updates.description !== undefined) {
            updates.description = sanitizeContentServer(updates.description);
        }
        await reconcileImageUpdate(ctx, current, updates, "image", "externalImage");
        await ctx.db.patch(id, updates);
    },
});

export const remove = mutation({
    args: { id: v.id("events") },
    handler: async (ctx, args) => {
        await requireEventAccess(ctx, args.id);
        await cascadeDeleteEvent(ctx, args.id);
    },
});

export const getParticipantCount = query({
    args: { eventId: v.id("events") },
    handler: async (ctx, args) => {
        const registrations = await ctx.db
            .query("registrations")
            .withIndex("by_event", (q) => q.eq("eventId", args.eventId))
            .collect();
        return registrations.filter((r) => r.status !== "cancelled").length;
    },
});

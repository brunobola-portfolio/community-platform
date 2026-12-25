import { mutation, query, type QueryCtx } from "./_generated/server";
import { ConvexError, v } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import { internal } from "./_generated/api";
import { assertClubScope, getAccess, requireArea, type Access } from "./lib/auth";
import { inClubScope } from "./lib/permissions";
import { reconcileImageUpdate } from "./lib/cascade";
import { uniqueSlug, validateMaxLength } from "./lib/validation";
import { matchesOf, type Tournament } from "./lib/tournament/store";
import { isDrawDone } from "./lib/registrationRules";
import { cleanClubInput } from "./lib/clubs/input";
import { teamsWithoutPlayers } from "./lib/clubs/ranking";
import { similarNames } from "./lib/clubs/similarNames";
import { cascadeDeleteClub, clubImageUrl, podiumOf, publicTournamentOf, publishedEventsOf, seasonRanking, type Club } from "./lib/clubs/store";

/**
 * Clubs: the sections of the association (petanca, sueca, theatre…), each with
 * its own page, events, tournaments and season ranking. An event belongs to a
 * club through events.clubId; everything else is read from there.
 */

const MAX_CLUBS = 60;
/** What the page lists; the browser splits it into live, next and past. */
const PAGE_EVENTS = 60;
const PAGE_RESULTS = 6;

/** Published clubs, light enough for the menu to ask on every visit. */
export const list = query({
    args: {},
    handler: async (ctx) => {
        const clubs = await ctx.db.query("clubs").withIndex("by_order").take(MAX_CLUBS);
        return Promise.all(clubs.filter((c) => c.published).map(async (c) => ({
            _id: c._id,
            name: c.name,
            slug: c.slug,
            modality: c.modality,
            tagline: c.tagline,
            schedule: c.schedule,
            imageUrl: await clubImageUrl(ctx, c),
        })));
    },
});

/** The club behind a public address. A draft opens only for whoever may edit it, as a preview. */
async function visibleClub(ctx: QueryCtx, slug: string): Promise<Club | null> {
    const club = await ctx.db.query("clubs").withIndex("by_slug", (q) => q.eq("slug", slug)).first();
    if (!club || club.published) return club;
    const access = await getAccess(ctx, "events");
    return access && inClubScope(access.clubIds, club._id) ? club : null;
}

async function tournamentSummary(ctx: QueryCtx, tournament: Tournament | null, withPodium: boolean) {
    if (!tournament) return null;
    const podium = withPodium ? await podiumOf(ctx, tournament) : [];
    const matches = tournament.status === "running" ? await matchesOf(ctx, tournament._id) : [];
    return {
        status: tournament.status,
        started: matches.some((m) => m.status === "played"),
        updatedAt: tournament.updatedAt,
        podium,
    };
}

async function eventSummary(ctx: QueryCtx, event: Doc<"events">, tournament: Tournament | null, withPodium: boolean) {
    return {
        _id: event._id,
        title: event.title,
        slug: event.slug,
        date: event.date,
        location: event.location,
        imageUrl: (event.image ? await ctx.storage.getUrl(event.image) : event.externalImage) || undefined,
        isTournament: event.isTournament ?? false,
        tournamentType: event.tournamentType,
        entryPrice: event.entryPrice,
        teamSize: event.teamSize,
        maxParticipants: event.maxParticipants,
        currentParticipants: event.currentParticipants,
        registrationOpen: event.registrationOpen,
        registrationDeadline: event.registrationDeadline,
        drawDone: await isDrawDone(ctx, event),
        tournament: await tournamentSummary(ctx, tournament, withPodium),
    };
}

/**
 * Everything a club's page shows except the ranking (see `ranking`). The
 * contacts are public because the board wrote them in fields that say so. No
 * clock here: a cached answer would go stale, so the browser decides what is
 * next and what is over.
 */
export const bySlug = query({
    args: { slug: v.string() },
    handler: async (ctx, args) => {
        const club = await visibleClub(ctx, args.slug);
        if (!club) return null;
        const events = await publishedEventsOf(ctx, club._id, PAGE_EVENTS);
        const tournaments = await Promise.all(events.map((e) => publicTournamentOf(ctx, e._id)));
        const withPodium = new Set(events.filter((_, i) => tournaments[i]?.status === "finished").slice(0, PAGE_RESULTS));
        return {
            club: {
                _id: club._id,
                name: club.name,
                slug: club.slug,
                modality: club.modality,
                tagline: club.tagline,
                description: club.description,
                rules: club.rules,
                schedule: club.schedule,
                venue: club.venue,
                contactName: club.contactName,
                contactPhone: club.contactPhone,
                contactEmail: club.contactEmail,
                imageUrl: await clubImageUrl(ctx, club),
                published: club.published,
                showRanking: club.showRanking === true,
            },
            events: await Promise.all(events.map((e, i) => eventSummary(ctx, e, tournaments[i], withPodium.has(e)))),
        };
    },
});

/**
 * The season table with players' names, only when the board turned it on and
 * only from tournaments that already show their players.
 * Apart from `bySlug` so that changing the year reloads the table alone.
 */
export const ranking = query({
    args: { slug: v.string(), season: v.optional(v.number()) },
    handler: async (ctx, args) => {
        const club = await visibleClub(ctx, args.slug);
        if (!club || club.showRanking !== true) return null;
        const table = await seasonRanking(ctx, club, "public", args.season);
        return table && { season: table.season, seasons: table.seasons, rows: table.rows };
    },
});

// ── Backoffice ────────────────────────────────────────────────────────────────

/** Every club the caller may edit, drafts included, with how many events each has. */
export const listAll = query({
    args: {},
    handler: async (ctx) => {
        const access = await getAccess(ctx, "events");
        if (!access) return [];
        const clubs = await ctx.db.query("clubs").withIndex("by_order").take(MAX_CLUBS);
        const events = await ctx.db.query("events").withIndex("by_date").order("desc").take(500);
        const count = new Map<string, number>();
        for (const { clubId } of events) if (clubId) count.set(clubId, (count.get(clubId) ?? 0) + 1);
        return Promise.all(clubs.filter((c) => inClubScope(access.clubIds, c._id)).map(async (c) => ({
            ...c,
            imageUrl: await clubImageUrl(ctx, c),
            eventCount: count.get(c._id) ?? 0,
        })));
    },
});

/** The full season table for the board, with what may be wrong in it and what the public table leaves out. */
export const rankingPreview = query({
    args: { id: v.id("clubs"), season: v.optional(v.number()) },
    handler: async (ctx, args) => {
        const access = await getAccess(ctx, "events");
        const club = await ctx.db.get(args.id);
        if (!access || !club || !inClubScope(access.clubIds, club._id)) return null;
        const table = await seasonRanking(ctx, club, "board", args.season);
        return table && {
            season: table.season,
            seasons: table.seasons,
            rows: table.rows,
            tournamentCount: table.tournaments.length,
            leftOut: table.leftOut,
            similar: similarNames(table.rows.map((r) => r.name), table.tournaments),
            teamsWithoutPlayers: teamsWithoutPlayers(table.tournaments),
        };
    },
});

/** Creating, ordering and deleting clubs changes the whole association, not one club. */
function assertAllClubs(access: Access) {
    if (access.clubIds !== undefined) {
        throw new ConvexError("O seu acesso está limitado a alguns clubes. Peça à Direção para criar, ordenar ou apagar clubes.");
    }
}

async function requireClub(ctx: QueryCtx, id: Id<"clubs">): Promise<{ access: Access; club: Club }> {
    const access = await requireArea(ctx, "events");
    assertClubScope(access, id);
    const club = await ctx.db.get(id);
    if (!club) throw new ConvexError("Este clube já não existe. Pode ter sido apagado noutra sessão.");
    return { access, club };
}

function cleanSlug(slug: string): string {
    validateMaxLength(slug, "endereço da página", 100);
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) throw new ConvexError("O endereço da página só pode ter letras, números e hífenes.");
    return slug;
}

/** A name and a modality are enough; the page starts hidden until someone publishes it. */
export const create = mutation({
    args: { name: v.string(), modality: v.string(), slug: v.string() },
    handler: async (ctx, args) => {
        const access = await requireArea(ctx, "events");
        assertAllClubs(access);
        await ctx.runMutation(internal.lib.rateLimit.checkAndConsume, { key: "content:create", userId: access.userId });
        const { name, modality } = cleanClubInput({ name: args.name, modality: args.modality });
        const clubs = await ctx.db.query("clubs").withIndex("by_order").order("desc").take(MAX_CLUBS);
        if (clubs.length >= MAX_CLUBS) throw new ConvexError(`Pode ter no máximo ${MAX_CLUBS} clubes.`);
        const now = Date.now();
        return await ctx.db.insert("clubs", {
            name: name as string,
            modality: modality as string,
            slug: await uniqueSlug(ctx, "clubs", cleanSlug(args.slug)),
            published: false,
            order: (clubs[0]?.order ?? 0) + 1,
            createdAt: now,
            updatedAt: now,
        });
    },
});

export const update = mutation({
    args: {
        id: v.id("clubs"),
        name: v.optional(v.string()),
        modality: v.optional(v.string()),
        // Follows the name until the page is first published; after that the address people shared stays
        slug: v.optional(v.string()),
        tagline: v.optional(v.string()),
        description: v.optional(v.string()),
        rules: v.optional(v.string()),
        schedule: v.optional(v.string()),
        venue: v.optional(v.string()),
        contactName: v.optional(v.string()),
        contactPhone: v.optional(v.string()),
        contactEmail: v.optional(v.string()),
        externalImage: v.optional(v.string()),
        published: v.optional(v.boolean()),
        showRanking: v.optional(v.boolean()),
        rankingPoints: v.optional(v.array(v.number())),
        rankingParticipation: v.optional(v.number()),
    },
    handler: async (ctx, { id, slug, externalImage, published, ...input }) => {
        const { access, club } = await requireClub(ctx, id);
        await ctx.runMutation(internal.lib.rateLimit.checkAndConsume, { key: "content:update", userId: access.userId });
        const updates: Partial<Club> = { ...cleanClubInput(input), updatedAt: Date.now() };
        if (published !== undefined) updates.published = published;
        if (slug !== undefined && slug !== club.slug && !club.published) {
            updates.slug = await uniqueSlug(ctx, "clubs", cleanSlug(slug));
        }
        if (externalImage !== undefined) updates.externalImage = externalImage;
        await reconcileImageUpdate(ctx, club, updates, "image", "externalImage");
        await ctx.db.patch(id, updates);
    },
});

/** Deletes the club and its page; events, tournaments and prize draws stay, without a club. */
export const remove = mutation({
    args: { id: v.id("clubs") },
    handler: async (ctx, args) => {
        const access = await requireArea(ctx, "events");
        assertAllClubs(access);
        const club = await ctx.db.get(args.id);
        if (club) await cascadeDeleteClub(ctx, club);
    },
});

/** Saves the order of the public list: the ids in the order the board left them. */
export const reorder = mutation({
    args: { ids: v.array(v.id("clubs")) },
    handler: async (ctx, args) => {
        const access = await requireArea(ctx, "events");
        assertAllClubs(access);
        for (const [i, id] of [...new Set(args.ids)].slice(0, MAX_CLUBS).entries()) {
            const club = await ctx.db.get(id);
            if (club && club.order !== i + 1) await ctx.db.patch(id, { order: i + 1 });
        }
    },
});

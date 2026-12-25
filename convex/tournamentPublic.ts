import { query } from "./_generated/server";
import { v } from "convex/values";
import { matchesOf, teamsOf } from "./lib/tournament/store";
import { isAutoName } from "./lib/tournament/teamNames";

/**
 * The live table people open on their phones at the venue, and the big screen.
 * Only for a published event whose tournament the board made public; player
 * names only when the board chose to show them. Phones, payments and the
 * registration behind a team never leave the backoffice.
 */
export const byEventSlug = query({
    args: { slug: v.string() },
    handler: async (ctx, args) => {
        const event = await ctx.db
            .query("events")
            .withIndex("by_slug", (q) => q.eq("slug", args.slug))
            .first();
        if (!event || event.status !== "published") return null;
        const tournament = await ctx.db
            .query("tournaments")
            .withIndex("by_event", (q) => q.eq("eventId", event._id))
            .first();
        const eventInfo = { title: event.title, slug: event.slug, date: event.date, location: event.location, modality: event.tournamentType };
        if (!tournament || !tournament.publicResults) return { event: eventInfo, tournament: null };
        // Before the draw the list is still the registrations: it stays in the backoffice
        const [teams, matches] = tournament.status === "setup" ? [[], []] : await Promise.all([teamsOf(ctx, tournament._id), matchesOf(ctx, tournament._id)]);
        return {
            event: eventInfo,
            tournament: {
                preset: tournament.preset,
                teamSize: tournament.teamSize,
                format: tournament.format,
                status: tournament.status,
                legs: tournament.legs,
                scoreLabel: tournament.scoreLabel,
                gamesPerMatch: tournament.gamesPerMatch,
                scoring: tournament.scoring,
                qualifiersPerGroup: tournament.qualifiersPerGroup,
                groupMode: tournament.groupMode,
                roundCount: tournament.roundCount,
                pairing: tournament.pairing,
                qualifiers: tournament.qualifiers,
                thirdPlace: tournament.thirdPlace,
                redraw: tournament.redraw,
                consolation: tournament.consolation,
                timeLimitMinutes: tournament.timeLimitMinutes,
                freeTables: tournament.freeTables,
                tables: tournament.tables,
                updatedAt: tournament.updatedAt,
            },
            teams: teams.map((t) => ({
                _id: t._id,
                code: t.code,
                // A name made from first names would show the players the board chose to hide
                name: !tournament.showPlayers && isAutoName(t.name, t.players, t.code) ? `Equipa ${t.code}` : t.name,
                players: tournament.showPlayers ? t.players : [],
                club: t.club,
                group: t.group,
                withdrawn: t.withdrawn,
            })),
            matches: matches.map((m) => ({
                _id: m._id,
                stage: m.stage,
                round: m.round,
                group: m.group,
                slot: m.slot,
                table: m.table,
                teamA: m.teamA,
                teamB: m.teamB,
                scoreA: m.scoreA,
                scoreB: m.scoreB,
                winner: m.winner,
                status: m.status,
                thirdPlace: m.thirdPlace,
                startedAt: m.startedAt,
            })),
        };
    },
});

/** Slugs of published events with a public tournament, so the agenda can offer "Classificação". */
export const publicSlugs = query({
    args: {},
    handler: async (ctx) => {
        const tournaments = await ctx.db.query("tournaments").take(200);
        const slugs: string[] = [];
        for (const t of tournaments) {
            if (!t.publicResults || t.status === "setup") continue;
            const event = await ctx.db.get(t.eventId);
            if (event?.status === "published") slugs.push(event.slug);
        }
        return slugs;
    },
});

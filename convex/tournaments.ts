import { query, mutation } from "./_generated/server";
import { ConvexError, v } from "convex/values";
import { getAccess, getEventAccess, requireEventAccess } from "./lib/auth";
import { validateMaxLength } from "./lib/validation";
import { cascadeDeleteTournament } from "./lib/cascade";
import { findPreset, presetForModality, presetRules } from "./lib/tournament/rules";
import { awaitsKnockout, phaseOf } from "./lib/tournament/phase";
import { registrationsIn } from "./lib/tournament/melee";
import { changesStructure, copiedRules, settingsChanges } from "./lib/tournament/settings";
import { assertSetup, loadState, matchesOf, refusing, teamsOf, requireTournament, type Tournament } from "./lib/tournament/store";
import { inClubScope } from "./lib/permissions";
import type { QueryCtx } from "./_generated/server";
import type { Id } from "./_generated/dataModel";

/**
 * A tournament lives on top of an event: the event is what the public sees and
 * registers for, the tournament holds the teams, the draw and the results.
 * One per event. Teams are in tournamentTeams.ts, the draw and results in
 * tournamentMatches.ts, the public view in tournamentPublic.ts.
 */

const scoring = v.object({
    fixedTotal: v.optional(v.number()),
    rankBy: v.union(v.literal("scored"), v.literal("points")),
    winPoints: v.number(),
    drawPoints: v.number(),
    lossPoints: v.number(),
    allowDraws: v.boolean(),
    targetScore: v.optional(v.number()),
    targetScoreKnockout: v.optional(v.number()),
    targetScoreBarrage: v.optional(v.number()),
    tieBreaks: v.optional(v.array(v.string())),
});
const format = v.union(v.literal("league"), v.literal("groups"), v.literal("knockout"), v.literal("rounds"));

/** Everything the backoffice workspace needs for one event, or null before it is prepared. */
export const forEvent = query({
    args: { eventId: v.id("events") },
    handler: async (ctx, args) => {
        if (!(await getEventAccess(ctx, args.eventId))) return null;
        const tournament = await ctx.db
            .query("tournaments")
            .withIndex("by_event", (q) => q.eq("eventId", args.eventId))
            .first();
        if (!tournament) return null;
        const [rawTeams, matches] = await Promise.all([teamsOf(ctx, tournament._id), matchesOf(ctx, tournament._id)]);
        // A team imported from a registration that was later cancelled or deleted would still be drawn
        const teams = await Promise.all(rawTeams.map(async (t) => {
            const rows = await Promise.all(registrationsIn(t).map((id) => ctx.db.get(id as Id<"registrations">)));
            const registrationGone: "cancelled" | "removed" | undefined = rows.some((r) => !r) ? "removed" : rows.some((r) => r?.status === "cancelled") ? "cancelled" : undefined;
            return { ...t, registrationGone };
        }));
        return { tournament, teams, matches };
    },
});

/** Only the tournaments of events that belong to one of these clubs. */
async function inScope(ctx: QueryCtx, all: Tournament[], clubIds: Id<"clubs">[]): Promise<Tournament[]> {
    const events = await Promise.all(all.map((t) => ctx.db.get(t.eventId)));
    return all.filter((_, i) => inClubScope(clubIds, events[i]?.clubId));
}

/** One line per tournament for the picker: progress at a glance. */
export const listSummaries = query({
    args: {},
    handler: async (ctx) => {
        const access = await getAccess(ctx, "events");
        if (!access) return [];
        const all = await ctx.db.query("tournaments").order("desc").take(200);
        const tournaments = access.clubIds === undefined ? all : await inScope(ctx, all, access.clubIds);
        return await Promise.all(tournaments.map(async (t) => {
            // Finished tournaments pile up over the years; only the live ones need counting
            if (t.status === "finished") return { _id: t._id, eventId: t.eventId, status: t.status, preset: t.preset, teams: 0, played: 0, total: 0 };
            const [teams, matches] = await Promise.all([teamsOf(ctx, t._id), matchesOf(ctx, t._id)]);
            const playable = matches.filter((m) => m.status !== "bye" && m.status !== "void");
            return {
                _id: t._id,
                eventId: t.eventId,
                status: t.status,
                preset: t.preset,
                teams: teams.filter((x) => !x.withdrawn).length,
                played: playable.filter((m) => m.status === "played").length,
                // Rounds and finals not drawn yet count too, as in the header of the tournament
                total: playable.length + (matches.length ? phaseOf({ rules: t, teams, matches }).undrawn : 0),
            };
        }));
    },
});

/** The last tournament of the same club, whose rules most likely serve again. */
export const lastOfClub = query({
    args: { eventId: v.id("events") },
    handler: async (ctx, args) => {
        if (!(await getEventAccess(ctx, args.eventId))) return null;
        const event = await ctx.db.get(args.eventId);
        if (!event?.clubId) return null;
        for (const t of await ctx.db.query("tournaments").order("desc").take(100)) {
            const other = await ctx.db.get(t.eventId);
            if (!other || other._id === event._id || other.clubId !== event.clubId) continue;
            return { _id: t._id, title: other.title, date: other.date, preset: t.preset, format: t.format, consolation: t.consolation, teamSize: t.teamSize, tables: t.tables };
        }
        return null;
    },
});

/** Prepares the tournament of an event with the rules of its modality, or with those of an earlier one. */
export const create = mutation({
    args: { eventId: v.id("events"), preset: v.optional(v.string()), teamSize: v.optional(v.number()), tables: v.optional(v.number()), copyFrom: v.optional(v.id("tournaments")) },
    handler: async (ctx, args) => {
        await requireEventAccess(ctx, args.eventId);
        const event = await ctx.db.get(args.eventId);
        if (!event) throw new ConvexError("Evento não encontrado.");
        const existing = await ctx.db
            .query("tournaments")
            .withIndex("by_event", (q) => q.eq("eventId", args.eventId))
            .first();
        if (existing) return existing._id;
        const preset = args.preset ? findPreset(args.preset) : presetForModality(event.tournamentType ?? event.title);
        const source = args.copyFrom ? await requireTournament(ctx, args.copyFrom) : null;
        const usual = source?.teamSize ?? (event.teamSize && event.teamSize >= 1 ? event.teamSize : preset.teamSize);
        // An event that takes teams says how big they are; one that takes people may still be played in teams
        const teamSize = args.teamSize ?? (source && (event.teamSize ?? 1) >= 2 ? event.teamSize as number : usual);
        const rules = source ? { ...copiedRules(source), teamSize } : { ...presetRules(preset), teamSize, publicResults: true, showPlayers: false };
        const id = await ctx.db.insert("tournaments", {
            eventId: args.eventId,
            ...rules,
            ...refusing(() => settingsChanges(rules, { teamSize, tables: args.tables ?? source?.tables ?? 0 })),
            // A team event's price is per team; the tournament counts per player
            feePerPlayer: event.entryPrice ? Math.round((event.entryPrice / ((event.teamSize ?? 1) >= 2 ? teamSize : 1)) * 100) / 100 : undefined,
            status: "setup",
            updatedAt: Date.now(),
        });
        // The agenda shows the trophy and the modality for tournaments
        if (!event.isTournament) await ctx.db.patch(args.eventId, { isTournament: true, tournamentType: event.tournamentType || preset.label });
        return id;
    },
});

/**
 * Saves the rules. Format, legs, groups and the scoring can only change before
 * the draw; visibility, fee, tables, the clock and notes can change at any time.
 */
export const updateSettings = mutation({
    args: {
        id: v.id("tournaments"),
        preset: v.optional(v.string()),
        format: v.optional(format),
        legs: v.optional(v.number()),
        teamSize: v.optional(v.number()),
        scoreLabel: v.optional(v.string()),
        gamesPerMatch: v.optional(v.number()),
        scoring: v.optional(scoring),
        groupCount: v.optional(v.number()),
        qualifiersPerGroup: v.optional(v.number()),
        thirdPlace: v.optional(v.boolean()),
        groupMode: v.optional(v.union(v.literal("all"), v.literal("barrage"))),
        roundCount: v.optional(v.number()),
        pairing: v.optional(v.union(v.literal("random"), v.literal("swiss"))),
        qualifiers: v.optional(v.number()),
        redraw: v.optional(v.boolean()),
        consolation: v.optional(v.boolean()),
        complementary: v.optional(v.boolean()),
        sideThirdPlace: v.optional(v.boolean()),
        timeLimitMinutes: v.optional(v.number()), // 0 clears it
        freeTables: v.optional(v.boolean()),
        tables: v.optional(v.number()),
        feePerPlayer: v.optional(v.number()),
        publicResults: v.optional(v.boolean()),
        showPlayers: v.optional(v.boolean()),
        notes: v.optional(v.string()),
    },
    handler: async (ctx, { id, ...args }) => {
        const tournament = await requireTournament(ctx, id);
        if (changesStructure(tournament, args)) assertSetup(tournament, "Mudar as regras");
        if (args.scoreLabel !== undefined) validateMaxLength(args.scoreLabel.trim(), "nome do resultado", 30);
        if (args.notes !== undefined) validateMaxLength(args.notes, "notas", 2000);
        const changes = refusing(() => settingsChanges(tournament, args));
        await ctx.db.patch(id, { ...changes, updatedAt: Date.now() });
    },
});

/** Closes the tournament (the public page shows the podium) or reopens it for a correction. */
export const setFinished = mutation({
    args: { id: v.id("tournaments"), finished: v.boolean() },
    handler: async (ctx, args) => {
        const tournament = await requireTournament(ctx, args.id);
        if (tournament.status === "setup") throw new ConvexError("Faça primeiro o sorteio dos jogos.");
        if (args.finished) {
            const state = await loadState(ctx, tournament);
            const { pending, draws } = phaseOf(state);
            const noFinal = "Falta a fase final: em Classificação, carregue em «Gerar fase final».";
            if (tournament.format === "groups" && awaitsKnockout(state)) throw new ConvexError(noFinal);
            if (pending) throw new ConvexError(`Ainda ${pending === 1 ? "falta 1 jogo" : `faltam ${pending} jogos`}. Lance os resultados ou, num jogo que não se vai realizar, use «Não se joga».`);
            if (draws.some((d) => d.kind === "knockout")) throw new ConvexError(noFinal);
            if (draws.length) throw new ConvexError(`Falta sortear: ${draws.map((d) => d.label.toLowerCase()).join(" e ")}. Abra «Jogos e resultados».`);
        }
        await ctx.db.patch(args.id, { status: args.finished ? "finished" : "running", updatedAt: Date.now() });
    },
});

/** Deletes the tournament (teams and results); the event and its registrations stay. */
export const remove = mutation({
    args: { id: v.id("tournaments") },
    handler: async (ctx, args) => {
        await requireTournament(ctx, args.id);
        await cascadeDeleteTournament(ctx, args.id);
    },
});

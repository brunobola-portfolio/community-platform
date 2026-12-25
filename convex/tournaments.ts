import { query, mutation } from "./_generated/server";
import { ConvexError, v } from "convex/values";
import { getAccess, getEventAccess, requireEventAccess } from "./lib/auth";
import { validateMaxLength } from "./lib/validation";
import { cascadeDeleteTournament } from "./lib/cascade";
import { findPreset, presetForModality, validateScoring, SUECA_POINTS_PER_GAME, MAX_SCORE } from "./lib/tournament/rules";
import { groupsError } from "./lib/tournament/schedule";
import { assertSetup, matchesOf, teamsOf, requireTournament, type Tournament } from "./lib/tournament/store";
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
            if (!t.registrationId) return { ...t, registrationGone: undefined };
            const row = await ctx.db.get(t.registrationId);
            const registrationGone: "cancelled" | "removed" | undefined = !row ? "removed" : row.status === "cancelled" ? "cancelled" : undefined;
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
        const all = await ctx.db.query("tournaments").take(200);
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
                total: playable.length,
            };
        }));
    },
});

/** Prepares the tournament of an event with the rules of its modality. */
export const create = mutation({
    args: { eventId: v.id("events"), preset: v.optional(v.string()) },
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
        const teamSize = event.teamSize && event.teamSize >= 1 ? event.teamSize : preset.teamSize;
        const id = await ctx.db.insert("tournaments", {
            eventId: args.eventId,
            preset: preset.id,
            format: preset.format,
            legs: 1,
            teamSize,
            scoreLabel: preset.scoreLabel,
            gamesPerMatch: preset.gamesPerMatch,
            scoring: preset.scoring,
            groupCount: preset.format === "groups" ? 2 : undefined,
            qualifiersPerGroup: preset.format === "groups" ? 2 : undefined,
            thirdPlace: preset.format !== "league",
            // A team event's price is per team; the tournament counts per player
            feePerPlayer: event.entryPrice ? Math.round((event.entryPrice / ((event.teamSize ?? 1) >= 2 ? teamSize : 1)) * 100) / 100 : undefined,
            status: "setup",
            publicResults: true,
            showPlayers: false,
            updatedAt: Date.now(),
        });
        // The agenda shows the trophy and the modality for tournaments
        if (!event.isTournament) await ctx.db.patch(args.eventId, { isTournament: true, tournamentType: event.tournamentType || preset.label });
        return id;
    },
});

/**
 * Saves the rules. Format, legs, groups and the scoring can only change before
 * the draw; visibility, fee, tables and notes can change at any time.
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
        tables: v.optional(v.number()),
        feePerPlayer: v.optional(v.number()),
        publicResults: v.optional(v.boolean()),
        showPlayers: v.optional(v.boolean()),
        notes: v.optional(v.string()),
    },
    handler: async (ctx, { id, ...args }) => {
        const tournament = await requireTournament(ctx, id);
        const structural = args.preset !== undefined || args.format !== undefined || args.legs !== undefined || args.teamSize !== undefined
            || args.gamesPerMatch !== undefined || args.scoring !== undefined || args.groupCount !== undefined || args.qualifiersPerGroup !== undefined || args.thirdPlace !== undefined;
        const changes: Partial<typeof tournament> = { ...args };
        if (structural) {
            const same = (key: keyof typeof args) => args[key] === undefined || JSON.stringify(args[key]) === JSON.stringify(tournament[key as keyof typeof tournament]);
            const changed = (["preset", "format", "legs", "teamSize", "gamesPerMatch", "scoring", "groupCount", "qualifiersPerGroup", "thirdPlace"] as const).some((k) => !same(k));
            if (changed) assertSetup(tournament, "Mudar as regras");
        }
        if (args.legs !== undefined && args.legs !== 1 && args.legs !== 2) throw new ConvexError("Escolha uma volta ou duas voltas.");
        if (args.teamSize !== undefined && (!Number.isInteger(args.teamSize) || args.teamSize < 1 || args.teamSize > 20)) throw new ConvexError("Uma equipa tem entre 1 e 20 jogadores.");
        if (args.gamesPerMatch !== undefined) {
            if (!Number.isInteger(args.gamesPerMatch) || args.gamesPerMatch < 1 || args.gamesPerMatch > 20) throw new ConvexError("O número de jogos por encontro vai de 1 a 20.");
            // Sueca: the total follows the number of games, so the two never disagree
            if (args.scoring?.fixedTotal !== undefined || tournament.scoring.fixedTotal !== undefined) {
                changes.scoring = { ...(args.scoring ?? tournament.scoring), fixedTotal: args.gamesPerMatch * SUECA_POINTS_PER_GAME };
            }
        }
        if (changes.scoring) {
            const problem = validateScoring(changes.scoring);
            if (problem) throw new ConvexError(problem);
        }
        if (args.scoreLabel !== undefined) {
            changes.scoreLabel = args.scoreLabel.trim() || "Pontos";
            validateMaxLength(changes.scoreLabel, "nome do resultado", 30);
        }
        if (args.tables !== undefined) {
            if (!Number.isInteger(args.tables) || args.tables < 0 || args.tables > 200) throw new ConvexError("O número de mesas vai de 0 a 200.");
            changes.tables = args.tables || undefined;
        }
        if (args.feePerPlayer !== undefined) {
            if (!Number.isFinite(args.feePerPlayer) || args.feePerPlayer < 0 || args.feePerPlayer > MAX_SCORE) throw new ConvexError("O valor da inscrição não é válido.");
            changes.feePerPlayer = args.feePerPlayer || undefined;
        }
        if (args.notes !== undefined) {
            validateMaxLength(args.notes, "notas", 2000);
            changes.notes = args.notes.trim() || undefined;
        }
        const nextFormat = args.format ?? tournament.format;
        if (nextFormat === "groups") {
            changes.groupCount = args.groupCount ?? tournament.groupCount ?? 2;
            changes.qualifiersPerGroup = args.qualifiersPerGroup ?? tournament.qualifiersPerGroup ?? 2;
            if (!Number.isInteger(changes.groupCount) || !Number.isInteger(changes.qualifiersPerGroup)) throw new ConvexError("Grupos e apurados são números inteiros.");
            const problem = groupsError(Number.MAX_SAFE_INTEGER, changes.groupCount, Math.min(changes.qualifiersPerGroup, 8));
            if (problem || changes.qualifiersPerGroup > 8) throw new ConvexError(problem ?? "Passam no máximo 8 equipas por grupo.");
        }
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
            const matches = await matchesOf(ctx, args.id);
            if (tournament.format === "groups" && !matches.some((m) => m.stage === "knockout")) {
                throw new ConvexError("Falta a fase final: em Classificação, carregue em «Gerar fase final».");
            }
            const pending = matches.filter((m) => m.status === "scheduled" || m.status === "postponed");
            if (pending.length) throw new ConvexError(`Ainda ${pending.length === 1 ? "falta 1 jogo" : `faltam ${pending.length} jogos`}. Lance os resultados ou, num jogo que não se vai realizar, use «Não se joga».`);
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

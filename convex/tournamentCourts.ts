import { mutation } from "./_generated/server";
import { ConvexError, v } from "convex/values";
import { callAll, callMatch, releaseMatch } from "./lib/tournament/courts";
import { change, getTournament, requireMatch, requireTournament } from "./lib/tournament/store";

/**
 * Calling matches to the courts on the day. A call starts the clock and shows
 * the match on the venue screen; saving the result frees the court.
 */

/** Calls one match, to the court given or to the first free one. Returns the court. */
export const call = mutation({
    args: { id: v.id("tournamentMatches"), table: v.optional(v.number()) },
    handler: async (ctx, args) => {
        const match = await requireMatch(ctx, args.id);
        if (!match) throw new ConvexError("Jogo não encontrado.");
        const tournament = await getTournament(ctx, match.tournamentId);
        if (tournament.status !== "running") throw new ConvexError("O torneio não está a decorrer.");
        return await change(ctx, tournament, (state) => callMatch(state, args.id, Date.now(), args.table));
    },
});

/** Fills every free court with the next matches. Returns how many were called. */
export const callNext = mutation({
    args: { tournamentId: v.id("tournaments") },
    handler: async (ctx, args) => {
        const tournament = await requireTournament(ctx, args.tournamentId);
        if (tournament.status !== "running") throw new ConvexError("O torneio não está a decorrer.");
        const called = await change(ctx, tournament, (state) => callAll(state, Date.now()));
        if (!called) throw new ConvexError("Não há jogos para chamar agora: ou as pistas estão ocupadas, ou faltam equipas livres.");
        return called;
    },
});

/** Takes a call back: the match returns to the queue and its court is free. */
export const release = mutation({
    args: { id: v.id("tournamentMatches") },
    handler: async (ctx, args) => {
        const match = await requireMatch(ctx, args.id);
        if (!match) throw new ConvexError("Jogo não encontrado.");
        const tournament = await getTournament(ctx, match.tournamentId);
        await change(ctx, tournament, (state) => releaseMatch(state, args.id));
    },
});

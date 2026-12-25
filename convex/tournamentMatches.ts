import { mutation } from "./_generated/server";
import { ConvexError, v } from "convex/values";
import { assertOpen, clearResult as clearInState, recordResult as recordInState, setVoid as voidInState } from "./lib/tournament/engine";
import { drawFinalIfReady, drawFirst, drawKnockoutRound as knockoutRoundInState, drawNextRound as nextRoundInState, drawSideBracket as sideBracketInState, startKnockout as startInState, undoLastDraw } from "./lib/tournament/draw";
import { isInPlay } from "./lib/tournament/courts";
import { change, getTournament, matchesOf, refusing, requireMatch, requireTournament, teamsOf, type Match, type Team, type Tournament } from "./lib/tournament/store";

/**
 * The draws and the results. Generating is only allowed on an empty schedule
 * and resetting asks for an explicit yes when results would be lost — the old
 * spreadsheet app wiped a whole afternoon of scores with one button. What each
 * one does to the tournament is pure code in lib/tournament.
 */

const seedOrder = (teams: Team[]) => [...teams].sort((a, b) => (a.seed ?? 999) - (b.seed ?? 999) || a.createdAt - b.createdAt);

/** A match and its tournament, for actions that need it still open. */
async function openMatch(ctx: Parameters<typeof requireMatch>[0], id: Match["_id"]): Promise<{ match: Match; tournament: Tournament }> {
    const match = await requireMatch(ctx, id);
    if (!match) throw new ConvexError("Jogo não encontrado.");
    const tournament = await getTournament(ctx, match.tournamentId);
    refusing(() => assertOpen(tournament.status));
    return { match, tournament };
}

function assertRunning(tournament: Tournament) {
    if (tournament.status !== "running") throw new ConvexError("Reabra o torneio antes de fazer outro sorteio.");
}

/** Draws the matches. "random" shuffles the teams; otherwise the seed order is kept. */
export const generate = mutation({
    args: { tournamentId: v.id("tournaments"), random: v.boolean(), avoidSameClub: v.optional(v.boolean()) },
    handler: async (ctx, args) => {
        const tournament = await requireTournament(ctx, args.tournamentId);
        if (tournament.status !== "setup" || (await matchesOf(ctx, tournament._id)).length) {
            throw new ConvexError("O sorteio já foi feito. Para o repetir, use «Refazer sorteio».");
        }
        const teams = (await teamsOf(ctx, tournament._id)).filter((t) => !t.withdrawn);
        const order = seedOrder(teams).map((t) => t._id);
        await change(ctx, tournament, (state) => drawFirst(state, order, { random: args.random, avoidSameClub: args.avoidSameClub }, Math.random));
        await ctx.db.patch(tournament._id, { status: "running", updatedAt: Date.now() });
    },
});

/** Deletes every match and goes back to setup. With results, only after an explicit yes. */
export const reset = mutation({
    args: { tournamentId: v.id("tournaments"), discardResults: v.boolean() },
    handler: async (ctx, args) => {
        const tournament = await requireTournament(ctx, args.tournamentId);
        const matches = await matchesOf(ctx, tournament._id);
        const results = matches.filter((m) => m.status === "played").length;
        if (results && !args.discardResults) throw new ConvexError(`Há ${results} ${results === 1 ? "resultado lançado" : "resultados lançados"}. Confirme que os quer apagar.`);
        for (const m of matches) await ctx.db.delete(m._id);
        for (const t of await teamsOf(ctx, tournament._id)) {
            if (t.group || t.withdrawn) await ctx.db.patch(t._id, { group: undefined, withdrawn: undefined });
        }
        await ctx.db.patch(tournament._id, { status: "setup", updatedAt: Date.now() });
        return results;
    },
});

/**
 * Records or corrects a result. A knockout winner moves on at once, and the
 * final of a tournament drawn round by round appears after the semi-finals.
 * `undone`: a later draw nobody had played was taken back by the correction.
 */
export const recordResult = mutation({
    args: { id: v.id("tournamentMatches"), scoreA: v.number(), scoreB: v.number(), winner: v.optional(v.union(v.literal("A"), v.literal("B"))) },
    handler: async (ctx, { id, ...input }) => {
        const { tournament } = await openMatch(ctx, id);
        return await change(ctx, tournament, (state) => {
            const { undone } = recordInState(state, id, input);
            const final = drawFinalIfReady(state, Math.random);
            return { undone: undone && !final };
        });
    },
});

/** Takes a result back; a knockout result whose next match was already played is refused. */
export const clearResult = mutation({
    args: { id: v.id("tournamentMatches") },
    handler: async (ctx, args) => {
        const match = await requireMatch(ctx, args.id);
        if (!match || match.status !== "played") return;
        const tournament = await getTournament(ctx, match.tournamentId);
        refusing(() => assertOpen(tournament.status));
        await change(ctx, tournament, (state) => clearInState(state, args.id));
    },
});

/**
 * "Não se joga": a league or group match that will not take place counts for
 * nobody, so the tournament can still be finished. A knockout match always
 * needs a winner (a result or a withdrawal), so it cannot be skipped.
 */
export const setVoid = mutation({
    args: { id: v.id("tournamentMatches"), voided: v.boolean() },
    handler: async (ctx, args) => {
        const { tournament } = await openMatch(ctx, args.id);
        await change(ctx, tournament, (state) => voidInState(state, args.id, args.voided));
    },
});

/** "Jogo adiado": stays in the round, out of the way until it is played. */
export const setPostponed = mutation({
    args: { id: v.id("tournamentMatches"), postponed: v.boolean() },
    handler: async (ctx, args) => {
        const match = await requireMatch(ctx, args.id);
        if (!match) throw new ConvexError("Jogo não encontrado.");
        if (match.status !== "scheduled" && match.status !== "postponed") throw new ConvexError("Só um jogo por disputar pode ser adiado.");
        const tournament = await getTournament(ctx, match.tournamentId);
        await ctx.db.patch(args.id, {
            status: args.postponed ? "postponed" : "scheduled",
            startedAt: undefined,
            ...(tournament.freeTables ? { table: undefined } : {}),
            updatedAt: Date.now(),
        });
    },
});

export const setTable = mutation({
    args: { id: v.id("tournamentMatches"), table: v.number() },
    handler: async (ctx, args) => {
        const match = await requireMatch(ctx, args.id);
        if (!Number.isInteger(args.table) || args.table < 0 || args.table > 200) throw new ConvexError("A mesa vai de 1 a 200.");
        if (match && args.table && isInPlay(match)) {
            const taken = (await matchesOf(ctx, match.tournamentId)).some((m) => m._id !== match._id && isInPlay(m) && m.table === args.table);
            if (taken) throw new ConvexError(`O número ${args.table} está ocupado por outro jogo.`);
        }
        await ctx.db.patch(args.id, { table: args.table || undefined, updatedAt: Date.now() });
    },
});

/** Groups or rounds are over: the best go to the final stage, and the others to the consolation if there is one. */
export const startKnockout = mutation({
    // `picks`: who the board sends through where a full tie crosses the last place
    args: { tournamentId: v.id("tournaments"), picks: v.optional(v.array(v.id("tournamentTeams"))) },
    handler: async (ctx, args) => {
        const tournament = await requireTournament(ctx, args.tournamentId);
        if (tournament.status !== "running") throw new ConvexError("Reabra o torneio antes de gerar a fase final.");
        return await change(ctx, tournament, (state) => startInState(state, Math.random, args.picks));
    },
});

/** Swiss system: draws the next round from the results so far. Returns its number. */
export const drawNextRound = mutation({
    args: { tournamentId: v.id("tournaments") },
    handler: async (ctx, args) => {
        const tournament = await requireTournament(ctx, args.tournamentId);
        assertRunning(tournament);
        return await change(ctx, tournament, (state) => nextRoundInState(state, Math.random));
    },
});

/** Draws the winners of a knockout round against each other. Returns the name of the round. */
export const drawKnockoutRound = mutation({
    args: { tournamentId: v.id("tournaments") },
    handler: async (ctx, args) => {
        const tournament = await requireTournament(ctx, args.tournamentId);
        assertRunning(tournament);
        return await change(ctx, tournament, (state) => knockoutRoundInState(state, Math.random));
    },
});

/** A bracket for those who lost early: the consolation of a straight knockout, or the complementary. Returns how many teams are in it. */
export const drawSideBracket = mutation({
    args: { tournamentId: v.id("tournaments"), side: v.union(v.literal("consolation"), v.literal("complementary")) },
    handler: async (ctx, args) => {
        const tournament = await requireTournament(ctx, args.tournamentId);
        assertRunning(tournament);
        return await change(ctx, tournament, (state) => sideBracketInState(state, args.side, Math.random));
    },
});

/** Takes back the last round drawn while nobody has played it. */
export const undoDraw = mutation({
    args: { tournamentId: v.id("tournaments") },
    handler: async (ctx, args) => {
        const tournament = await requireTournament(ctx, args.tournamentId);
        assertRunning(tournament);
        return await change(ctx, tournament, (state) => undoLastDraw(state));
    },
});

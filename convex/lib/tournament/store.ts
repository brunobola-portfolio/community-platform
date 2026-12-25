import { ConvexError } from "convex/values";
import type { MutationCtx, QueryCtx } from "../../_generated/server";
import type { Doc, Id } from "../../_generated/dataModel";
import { requireArea, requireEventAccess } from "../auth";
import { knockoutRoundTotal, nextPosition } from "./bracket";

/**
 * Database helpers shared by the tournament modules: loading a tournament
 * with its teams and matches, and moving a knockout winner forward.
 */

export type Tournament = Doc<"tournaments">;
export type Team = Doc<"tournamentTeams">;
export type Match = Doc<"tournamentMatches">;

export async function getTournament(ctx: QueryCtx, id: Id<"tournaments">): Promise<Tournament> {
    const tournament = await ctx.db.get(id);
    if (!tournament) throw new ConvexError("Torneio não encontrado.");
    return tournament;
}

/** First line of every tournament mutation: the caller may run this tournament's event. */
export async function requireTournament(ctx: MutationCtx, id: Id<"tournaments">): Promise<Tournament> {
    await requireArea(ctx, "events");
    const tournament = await getTournament(ctx, id);
    await requireEventAccess(ctx, tournament.eventId);
    return tournament;
}

/** The same for a match or a team; null when it is already gone. */
export async function requireMatch(ctx: MutationCtx, id: Id<"tournamentMatches">): Promise<Match | null> {
    await requireArea(ctx, "events");
    const match = await ctx.db.get(id);
    if (match) await requireTournament(ctx, match.tournamentId);
    return match;
}

export async function requireTeam(ctx: MutationCtx, id: Id<"tournamentTeams">): Promise<Team | null> {
    await requireArea(ctx, "events");
    const team = await ctx.db.get(id);
    if (team) await requireTournament(ctx, team.tournamentId);
    return team;
}

export async function teamsOf(ctx: QueryCtx, tournamentId: Id<"tournaments">): Promise<Team[]> {
    const teams = await ctx.db
        .query("tournamentTeams")
        .withIndex("by_tournament", (q) => q.eq("tournamentId", tournamentId))
        .collect();
    return teams.sort((a, b) => a.code.length - b.code.length || a.code.localeCompare(b.code));
}

export async function matchesOf(ctx: QueryCtx, tournamentId: Id<"tournaments">, stage?: Match["stage"]): Promise<Match[]> {
    const rows = await ctx.db
        .query("tournamentMatches")
        .withIndex("by_tournament", (q) => (stage ? q.eq("tournamentId", tournamentId).eq("stage", stage) : q.eq("tournamentId", tournamentId)))
        .collect();
    return rows.sort((a, b) => a.round - b.round || (a.group ?? "").localeCompare(b.group ?? "") || a.slot - b.slot);
}

/** Changing who plays or the rules is only safe before the draw. */
export function assertSetup(tournament: Tournament, what: string) {
    if (tournament.status !== "setup") {
        throw new ConvexError(`${what} só é possível antes do sorteio. Para mudar, use «Refazer sorteio» no separador Jogos.`);
    }
}

export async function touch(ctx: MutationCtx, tournament: Tournament) {
    await ctx.db.patch(tournament._id, { updatedAt: Date.now() });
}

function findAt(knockout: Match[], round: number, slot: number, thirdPlace = false): Match | undefined {
    return knockout.find((m) => m.round === round && m.slot === slot && Boolean(m.thirdPlace) === thirdPlace);
}

/** The matches a knockout result feeds: the next round and, from a semi-final, the 3rd place match. */
export function dependents(knockout: Match[], match: Match): { next?: Match; side?: "A" | "B"; third?: Match } {
    if (match.thirdPlace) return {};
    const rounds = knockoutRoundTotal(knockout);
    const pos = nextPosition(match.round, match.slot, rounds);
    const next = pos ? findAt(knockout, pos.round, pos.slot) : undefined;
    const third = match.round === rounds - 1 ? findAt(knockout, rounds, 1, true) : undefined;
    return { next, side: pos?.side, third };
}

/**
 * Writes (or clears, with undefined) the teams a knockout result sends on: the
 * winner to the next round, the loser of a semi-final to the 3rd place match.
 * Refuses when a later match is already decided, so a correction never leaves
 * a bracket where someone who lost is still playing. A later match that now
 * faces a withdrawn team is settled at once in favour of the other side.
 */
export async function propagate(ctx: MutationCtx, knockout: Match[], match: Match, winner?: Id<"tournamentTeams">, loser?: Id<"tournamentTeams">) {
    const positions = dependents(knockout, match);
    // Read again: a walkover earlier in this same mutation may have changed them
    const next = positions.next ? await ctx.db.get(positions.next._id) : null;
    const third = positions.third ? await ctx.db.get(positions.third._id) : null;
    for (const later of [next, third]) {
        if (later?.status === "played") {
            throw new ConvexError("Já há resultado no jogo seguinte do quadro. Anule primeiro esse resultado e depois corrija este.");
        }
        // A walkover was decided by who came through here: undo it (and what it fed), then settle again below
        if (later?.status === "void") {
            await propagate(ctx, knockout, later, undefined, undefined);
            await ctx.db.patch(later._id, { status: "scheduled", winner: undefined, updatedAt: Date.now() });
        }
    }
    const now = Date.now();
    if (next && positions.side) await ctx.db.patch(next._id, positions.side === "A" ? { teamA: winner, updatedAt: now } : { teamB: winner, updatedAt: now });
    if (third) {
        const thirdSide = match.slot % 2 === 0 ? "teamA" : "teamB";
        await ctx.db.patch(third._id, { [thirdSide]: loser, updatedAt: now });
    }
    for (const later of [next, third]) if (later) await settleWalkover(ctx, knockout, later._id);
}

/**
 * A knockout match still to play where one side has withdrawn: the other side
 * goes through without playing, and so on up the bracket. Nothing happens
 * while the opponent is unknown; the result that brings one in settles it.
 */
export async function settleWalkover(ctx: MutationCtx, knockout: Match[], matchId: Id<"tournamentMatches">) {
    const match = await ctx.db.get(matchId);
    if (!match || (match.status !== "scheduled" && match.status !== "postponed") || !match.teamA || !match.teamB) return;
    const [a, b] = await Promise.all([ctx.db.get(match.teamA), ctx.db.get(match.teamB)]);
    if (Boolean(a?.withdrawn) === Boolean(b?.withdrawn)) return;
    const winner = a?.withdrawn ? match.teamB : match.teamA;
    const loser = a?.withdrawn ? match.teamA : match.teamB;
    await ctx.db.patch(match._id, { status: "void", winner, updatedAt: Date.now() });
    await propagate(ctx, knockout, match, winner, loser);
}

/** True once the final stage exists: group and league results then stay as they were seeded. */
export function hasKnockout(matches: Match[]): boolean {
    return matches.some((m) => m.stage === "knockout");
}

import { ConvexError } from "convex/values";
import type { MutationCtx, QueryCtx } from "../../_generated/server";
import type { Doc, Id } from "../../_generated/dataModel";
import { requireArea, requireEventAccess } from "../auth";
import { NEW_PREFIX, RuleError, copyState, type MatchState, type TeamState, type TournamentState } from "./model";

/**
 * Between the database and the pure tournament code: loads a tournament as
 * plain data, lets that code change it, and writes only what is different.
 * Every rule lives in the pure modules, so the tests run the same thing.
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

/** Runs pure tournament code and turns its refusals into the message people see. */
export function refusing<T>(work: () => T): T {
    try {
        return work();
    } catch (error) {
        if (error instanceof RuleError) throw new ConvexError(error.message);
        throw error;
    }
}

export async function loadState(ctx: QueryCtx, tournament: Tournament): Promise<TournamentState> {
    const [teams, matches] = await Promise.all([teamsOf(ctx, tournament._id), matchesOf(ctx, tournament._id)]);
    return { rules: tournament, teams, matches };
}

const MATCH_FIELDS = ["round", "slot", "group", "table", "teamA", "teamB", "scoreA", "scoreB", "winner", "status", "thirdPlace", "startedAt", "skipped"] as const;
const TEAM_FIELDS = ["group", "withdrawn"] as const;

function changed<T extends object>(before: T, after: T, fields: readonly (keyof T)[]): Partial<T> | null {
    const patch: Partial<T> = {};
    for (const key of fields) if (before[key] !== after[key]) patch[key] = after[key];
    return Object.keys(patch).length ? patch : null;
}

function toDocument({ _id, ...match }: MatchState): Omit<Match, "_id" | "_creationTime" | "tournamentId" | "updatedAt"> {
    return {
        ...match,
        teamA: match.teamA as Id<"tournamentTeams"> | undefined,
        teamB: match.teamB as Id<"tournamentTeams"> | undefined,
        winner: match.winner as Id<"tournamentTeams"> | undefined,
    };
}

async function saveTeams(ctx: MutationCtx, before: TeamState[], after: TeamState[]) {
    const old = new Map(before.map((t) => [t._id, t]));
    for (const team of after) {
        const patch = changed(old.get(team._id) as TeamState, team, TEAM_FIELDS);
        if (patch) await ctx.db.patch(team._id as Id<"tournamentTeams">, { ...(patch as Partial<Team>) });
    }
}

async function saveMatches(ctx: MutationCtx, tournament: Tournament, before: MatchState[], after: MatchState[]) {
    const now = Date.now();
    const old = new Map(before.map((m) => [m._id, m]));
    for (const match of after) {
        if (match._id.startsWith(NEW_PREFIX)) {
            await ctx.db.insert("tournamentMatches", { ...toDocument(match), tournamentId: tournament._id, updatedAt: now });
            continue;
        }
        const patch = changed(old.get(match._id) as MatchState, match, MATCH_FIELDS);
        if (patch) await ctx.db.patch(match._id as Id<"tournamentMatches">, { ...(patch as Partial<Match>), updatedAt: now });
        old.delete(match._id);
    }
    for (const gone of old.keys()) await ctx.db.delete(gone as Id<"tournamentMatches">);
}

/**
 * The one way a tournament changes after the draw: load it, run the pure code
 * on a copy, write the difference. A refusal leaves everything as it was.
 */
export async function change<T>(ctx: MutationCtx, tournament: Tournament, work: (state: TournamentState) => T): Promise<T> {
    const before = await loadState(ctx, tournament);
    const after = copyState(before);
    const result = refusing(() => work(after));
    await saveMatches(ctx, tournament, before.matches, after.matches);
    await saveTeams(ctx, before.teams, after.teams);
    await touch(ctx, tournament);
    return result;
}

import type { MutationCtx, QueryCtx } from "../../_generated/server";
import type { Doc, Id } from "../../_generated/dataModel";
import { cleanupStorageOnDelete } from "../cascade";
import { finalPlacings } from "../tournament/placings";
import { matchesOf, teamsOf, type Team, type Tournament } from "../tournament/store";
import { isAutoName } from "../tournament/teamNames";
import { computeRanking, rankingRules, type RankingRow, type RankingTournament } from "./ranking";
import { selectSeason, type HiddenReason, type RankingAudience } from "./season";

/** Database helpers of the clubs: their events, the season table and the delete. */

export type Club = Doc<"clubs">;

/** Enough for decades of a club; keeps one query far from the read limits. */
const MAX_CLUB_EVENTS = 400;
/** A season with more finished tournaments than this would be one a day. */
const MAX_SEASON_TOURNAMENTS = 60;

export async function clubImageUrl(ctx: QueryCtx, club: Club): Promise<string | undefined> {
    return (club.image ? await ctx.storage.getUrl(club.image) : club.externalImage) || undefined;
}

/** Events of a club, drafts included, latest date first. */
function eventsOf(ctx: QueryCtx, clubId: Id<"clubs">, limit: number): Promise<Doc<"events">[]> {
    return ctx.db.query("events").withIndex("by_club", (q) => q.eq("clubId", clubId)).order("desc").take(limit);
}

export async function publishedEventsOf(ctx: QueryCtx, clubId: Id<"clubs">, limit: number): Promise<Doc<"events">[]> {
    return (await eventsOf(ctx, clubId, limit)).filter((e) => e.status === "published");
}

function tournamentOf(ctx: QueryCtx, eventId: Id<"events">): Promise<Tournament | null> {
    return ctx.db.query("tournaments").withIndex("by_event", (q) => q.eq("eventId", eventId)).first();
}

/** The event's tournament once the public may see it: drawn, and not hidden by the board. */
export async function publicTournamentOf(ctx: QueryCtx, eventId: Id<"events">): Promise<Tournament | null> {
    const tournament = await tournamentOf(ctx, eventId);
    return tournament && tournament.publicResults && tournament.status !== "setup" ? tournament : null;
}

/** A name made from first names would show the players the board chose to hide. */
function publicTeam(tournament: Tournament, team: Team) {
    const hidden = !tournament.showPlayers && isAutoName(team.name, team.players, team.code);
    return { name: hidden ? `Equipa ${team.code}` : team.name, players: tournament.showPlayers ? team.players : [] };
}

export interface PodiumEntry {
    place: number;
    name: string;
    players: string[];
}

/** First three places of a finished tournament, as the public may read them. */
export async function podiumOf(ctx: QueryCtx, tournament: Tournament): Promise<PodiumEntry[]> {
    const [teams, matches] = await Promise.all([teamsOf(ctx, tournament._id), matchesOf(ctx, tournament._id)]);
    const byId = new Map<string, Team>(teams.map((t) => [t._id, t]));
    return finalPlacings(tournament, teams, matches)
        .filter((p) => p.place <= 3)
        .sort((a, b) => a.place - b.place)
        .slice(0, 4)
        .flatMap((p) => {
            const team = byId.get(p.teamId);
            return team ? [{ place: p.place, ...publicTeam(tournament, team) }] : [];
        });
}

export interface SeasonRanking {
    season: number;
    /** Years with at least one finished tournament, latest first. */
    seasons: number[];
    rows: RankingRow[];
    /** What the rows came from, for the notes the backoffice adds. */
    tournaments: RankingTournament[];
    /** How many of them the public table does not count, and why. */
    leftOut: Record<HiddenReason, number>;
}

/**
 * The season table of a club, or null while there is nothing to show. For the
 * public it is built only from tournaments that show results and players (see
 * season.ts), so it never names someone a board chose to keep off the site.
 */
export async function seasonRanking(ctx: QueryCtx, club: Club, audience: RankingAudience, wanted?: number): Promise<SeasonRanking | null> {
    const events = await eventsOf(ctx, club._id, MAX_CLUB_EVENTS);
    const found = await Promise.all(events.map(async (event) => ({ event, tournament: await tournamentOf(ctx, event._id) })));
    const finished = found.flatMap(({ event, tournament }) => (tournament?.status === "finished"
        ? [{ date: event.date, eventPublished: event.status === "published", publicResults: tournament.publicResults, showPlayers: tournament.showPlayers, tournament }]
        : []));
    const selection = selectSeason(finished, audience, wanted);
    if (!selection) return null;
    const { season, seasons, leftOut } = selection;
    const tournaments = await Promise.all(selection.tournaments.slice(0, MAX_SEASON_TOURNAMENTS).map(async ({ date, tournament }) => {
        const [teams, matches] = await Promise.all([teamsOf(ctx, tournament._id), matchesOf(ctx, tournament._id)]);
        return { date, teams, placings: finalPlacings(tournament, teams, matches) };
    }));
    return { season, seasons, rows: computeRanking(tournaments, rankingRules(club)), tournaments, leftOut };
}

/**
 * A person limited to clubs loses only this one. The list may end up empty,
 * which still means "no club": removing the field instead would open every
 * event to them.
 */
async function forgetClubInAccounts(ctx: MutationCtx, clubId: Id<"clubs">) {
    // By the field and not by role: an account that stopped being staff keeps its old list
    const users = await ctx.db.query("users").collect();
    for (const user of users) {
        if (user.clubIds?.includes(clubId)) {
            await ctx.db.patch(user._id, { clubIds: user.clubIds.filter((id) => id !== clubId) });
        }
    }
}

/** Deletes a club. Its events, registrations, tournaments and prize draws stay, without a club. */
export async function cascadeDeleteClub(ctx: MutationCtx, club: Club) {
    const events = await ctx.db.query("events").withIndex("by_club", (q) => q.eq("clubId", club._id)).collect();
    for (const event of events) await ctx.db.patch(event._id, { clubId: undefined });
    for (const raffle of await ctx.db.query("raffles").collect()) {
        if (raffle.clubId === club._id) await ctx.db.patch(raffle._id, { clubId: undefined });
    }
    await forgetClubInAccounts(ctx, club._id);
    await cleanupStorageOnDelete(ctx, club, ["image"], ["externalImage"]);
    await ctx.db.delete(club._id);
}

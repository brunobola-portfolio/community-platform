/**
 * Season ranking of a club: what each player earned in the finished
 * tournaments of one calendar year. Pure, so the public page, the backoffice
 * and the tests read the same table.
 *
 * A season is the calendar year of the tournament's date (January to December):
 * it is the year printed on the poster, and it needs no setting to explain.
 */

import { playerKey } from '../tournament/teamNames';

/** Points by final place, first place first. */
export const DEFAULT_RANKING_POINTS: readonly number[] = [10, 8, 6, 5, 4, 3, 2, 1];
/** What everyone placed below the last scoring place earns for taking part. */
export const DEFAULT_PARTICIPATION = 1;
export const MAX_RANKING_PLACES = 32;
export const MAX_RANKING_POINTS = 1000;

export interface RankingRules {
    points: readonly number[];
    participation: number;
}

export interface RankingTeam {
    _id: string;
    players: string[];
    withdrawn?: boolean;
}

export interface RankingTournament {
    /** Wall-clock date of the event ("2026-05-10T15:00"). */
    date: string;
    teams: RankingTeam[];
    placings: { teamId: string; place: number }[];
}

export interface RankingRow {
    /** 1-based; players level on every criterion share it. */
    rank: number;
    name: string;
    points: number;
    /** Tournaments won. */
    titles: number;
    /** Tournaments played. */
    played: number;
    bestPlace: number;
}

export function rankingRules(club: { rankingPoints?: number[]; rankingParticipation?: number }): RankingRules {
    return {
        points: club.rankingPoints?.length ? club.rankingPoints : DEFAULT_RANKING_POINTS,
        participation: club.rankingParticipation ?? DEFAULT_PARTICIPATION,
    };
}

/** Why the board's points cannot be saved, in words; null when they can. */
export function rankingRulesError(rules: RankingRules): string | null {
    const { points, participation } = rules;
    if (!points.length) return 'Indique os pontos pelo menos para o 1.º lugar.';
    if (points.length > MAX_RANKING_PLACES) return `O ranking dá pontos no máximo a ${MAX_RANKING_PLACES} lugares.`;
    if ([...points, participation].some((n) => !Number.isInteger(n) || n < 0 || n > MAX_RANKING_POINTS)) {
        return `Os pontos do ranking são números inteiros de 0 a ${MAX_RANKING_POINTS}.`;
    }
    if (points.some((n, i) => i > 0 && n > points[i - 1])) return 'Um lugar não pode valer mais pontos do que o lugar acima.';
    if (participation > points[points.length - 1]) return 'A participação não pode valer mais do que o último lugar com pontos.';
    return null;
}

/** The season an event belongs to; null when its date cannot be read. */
export function seasonOf(date: string): number | null {
    const match = /^(\d{4})-\d{2}-\d{2}/.exec(date.trim());
    return match ? Number(match[1]) : null;
}

export function pointsForPlace(place: number, rules: RankingRules): number {
    return rules.points[place - 1] ?? rules.participation;
}

interface Tally {
    key: string;
    name: string;
    points: number;
    played: number;
    /** How many times each place was reached; index 0 = 1st. */
    places: number[];
}

/**
 * The best place of each player in one tournament. Someone listed in two teams
 * counts once, with the better one, so a repeated name never earns twice.
 */
function bestPlaces(tournament: RankingTournament): Map<string, { name: string; place: number }> {
    const placeOf = new Map(tournament.placings.map((p) => [p.teamId, p.place]));
    const best = new Map<string, { name: string; place: number }>();
    for (const team of tournament.teams) {
        const place = placeOf.get(team._id);
        if (place === undefined || team.withdrawn) continue;
        for (const player of team.players) {
            const key = playerKey(player);
            if (!key) continue;
            const known = best.get(key);
            if (!known || place < known.place) best.set(key, { name: player.replace(/\s+/g, ' ').trim(), place });
        }
    }
    return best;
}

/**
 * Order: points, then who has more 1st places, then more 2nd places and so on
 * (only places that give points), then who played more tournaments. Players
 * still level share the place and are listed by name.
 */
function compareTallies(a: Tally, b: Tally, scoringPlaces: number): number {
    if (a.points !== b.points) return b.points - a.points;
    for (let i = 0; i < scoringPlaces; i++) {
        const diff = (b.places[i] ?? 0) - (a.places[i] ?? 0);
        if (diff) return diff;
    }
    return b.played - a.played;
}

export function computeRanking(tournaments: RankingTournament[], rules: RankingRules): RankingRow[] {
    const tallies = new Map<string, Tally>();
    // Oldest first, so the name shown is the way it was last written
    for (const tournament of [...tournaments].sort((a, b) => a.date.localeCompare(b.date))) {
        for (const [key, { name, place }] of bestPlaces(tournament)) {
            const tally = tallies.get(key) ?? { key, name, points: 0, played: 0, places: [] };
            tally.name = name;
            tally.points += pointsForPlace(place, rules);
            tally.played++;
            tally.places[place - 1] = (tally.places[place - 1] ?? 0) + 1;
            tallies.set(key, tally);
        }
    }
    const list = [...tallies.values()];
    list.sort((a, b) => compareTallies(a, b, rules.points.length) || a.name.localeCompare(b.name, 'pt'));
    const rows: RankingRow[] = [];
    list.forEach((tally, i) => {
        const level = i > 0 && compareTallies(list[i - 1], tally, rules.points.length) === 0;
        rows.push({
            rank: level ? rows[i - 1].rank : i + 1,
            name: tally.name,
            points: tally.points,
            titles: tally.places[0] ?? 0,
            played: tally.played,
            bestPlace: tally.places.findIndex((n) => n > 0) + 1,
        });
    });
    return rows;
}

/** Teams that played without any player name: their points reach nobody, and the board should know. */
export function teamsWithoutPlayers(tournaments: RankingTournament[]): number {
    return tournaments.reduce((sum, t) => sum + t.teams.filter((team) => !team.withdrawn && !team.players.some((p) => playerKey(p))).length, 0);
}

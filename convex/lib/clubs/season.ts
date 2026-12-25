import { seasonOf } from './ranking';

/**
 * Which finished tournaments make up a season table. The public table names
 * players, so it only takes tournaments whose board chose to show both the
 * results and the players; the board's own table takes them all.
 */

export type RankingAudience = 'public' | 'board';

/** Why a tournament stays out of the public table; the first that applies. */
export type HiddenReason = 'draftEvent' | 'hiddenResults' | 'hiddenPlayers';

export interface FinishedTournament {
    /** Wall-clock date of the event. */
    date: string;
    eventPublished: boolean;
    publicResults: boolean;
    showPlayers: boolean;
}

export function hiddenReason(t: Omit<FinishedTournament, 'date'>): HiddenReason | null {
    if (!t.eventPublished) return 'draftEvent';
    if (!t.publicResults) return 'hiddenResults';
    return t.showPlayers ? null : 'hiddenPlayers';
}

export interface SeasonSelection<T> {
    season: number;
    /** Years with something to show to this audience, latest first. */
    seasons: number[];
    tournaments: T[];
    /** Tournaments of the season missing from the public table. Always zero for the public. */
    leftOut: Record<HiddenReason, number>;
}

/**
 * Filters before anything else is worked out: a year whose tournaments are all
 * hidden must not even appear in the public list of years.
 */
export function selectSeason<T extends FinishedTournament>(finished: T[], audience: RankingAudience, wanted?: number): SeasonSelection<T> | null {
    const allowed = audience === 'public' ? finished.filter((t) => hiddenReason(t) === null) : finished;
    const seasons = [...new Set(allowed.map((t) => seasonOf(t.date)))].filter((s) => s !== null).sort((a, b) => b - a);
    if (!seasons.length) return null;
    const season = wanted !== undefined && seasons.includes(wanted) ? wanted : seasons[0];
    const tournaments = allowed.filter((t) => seasonOf(t.date) === season);
    const leftOut = { draftEvent: 0, hiddenResults: 0, hiddenPlayers: 0 };
    for (const t of tournaments) {
        const reason = hiddenReason(t);
        if (reason) leftOut[reason]++;
    }
    return { season, seasons, tournaments, leftOut };
}

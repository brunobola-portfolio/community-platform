/**
 * The table, or tables, of a tournament: one per group, or a single one for a
 * league and for the "rounds" format. Pools with a decider follow the matches,
 * not the points: the numbers are there to read, the places come from who won.
 */

import { barragePlaces } from './barrage';
import { computeStandings, type StandingRow } from './standings';
import type { FormatRules } from './rules';
import type { MatchState, TeamState } from './model';

export interface TournamentTable {
    group?: string;
    rows: StandingRow[];
}

type TableRules = Pick<FormatRules, 'format' | 'scoring' | 'groupMode'>;

const toEntry = (t: TeamState) => ({ id: t._id, name: t.name, withdrawn: t.withdrawn });

export function groupNames(teams: Pick<TeamState, 'group'>[]): string[] {
    return [...new Set(teams.map((t) => t.group).filter((g): g is string => Boolean(g)))].sort((a, b) => a.length - b.length || a.localeCompare(b));
}

/** Puts a pool in the order its matches decided; the places still open share the next number. */
function barrageRows(rows: StandingRow[], matches: MatchState[], group: string): StandingRow[] {
    const places = barragePlaces(matches, group);
    const placeOf = (row: StandingRow) => {
        const place = places.indexOf(row.teamId);
        return place < 0 ? undefined : place + 1;
    };
    // An undecided team sits between those already through and those already out
    const open = places[1] === undefined ? (places[0] === undefined ? 1 : 2) : 3;
    const sorted = [...rows].sort((a, b) => Number(a.withdrawn) - Number(b.withdrawn) || (placeOf(a) ?? open - 0.5) - (placeOf(b) ?? open - 0.5) || a.rank - b.rank);
    return sorted.map((row) => ({ ...row, rank: placeOf(row) ?? open }));
}

/** Teams that share a place keep it, but the ones sent to the final stage are listed first. */
function throughFirst(rows: StandingRow[], matches: MatchState[]): StandingRow[] {
    const through = new Set(matches.filter((m) => m.stage === 'knockout').flatMap((m) => [m.teamA, m.teamB]));
    if (!through.size) return rows;
    return [...rows].sort((a, b) => a.rank - b.rank || Number(through.has(b.teamId)) - Number(through.has(a.teamId)));
}

export function tournamentTables(rules: TableRules, teams: TeamState[], matches: MatchState[]): TournamentTable[] {
    if (rules.format === 'league' || rules.format === 'rounds') {
        return [{ rows: throughFirst(computeStandings(teams.map(toEntry), matches.filter((m) => m.stage === 'league'), rules.scoring), matches) }];
    }
    return groupNames(teams).map((group) => {
        const rows = computeStandings(teams.filter((t) => t.group === group).map(toEntry), matches.filter((m) => m.group === group), rules.scoring);
        return { group, rows: rules.groupMode === 'barrage' ? barrageRows(rows, matches, group) : throughFirst(rows, matches) };
    });
}

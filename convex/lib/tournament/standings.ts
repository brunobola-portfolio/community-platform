/**
 * The table: games, wins, draws, losses, points for and against, and the
 * order with its tie-breaks. The same function feeds the backoffice, the
 * public page and the printouts, so the three never disagree.
 */

import type { ScoringRules } from './rules';

export interface StandingTeam {
    id: string;
    name: string;
    withdrawn?: boolean;
}

export interface StandingMatch {
    teamA?: string;
    teamB?: string;
    scoreA?: number;
    scoreB?: number;
    status: string;
}

export interface StandingRow {
    teamId: string;
    name: string;
    played: number;
    won: number;
    drawn: number;
    lost: number;
    scored: number;
    conceded: number;
    diff: number;
    /** What the table is sorted by: points scored (Sueca) or league points. */
    points: number;
    /** 1-based; teams level on every criterion share it. */
    rank: number;
    withdrawn: boolean;
}

function emptyRow(team: StandingTeam): StandingRow {
    return { teamId: team.id, name: team.name, played: 0, won: 0, drawn: 0, lost: 0, scored: 0, conceded: 0, diff: 0, points: 0, rank: 0, withdrawn: team.withdrawn ?? false };
}

function isCounted(m: StandingMatch): m is Required<Pick<StandingMatch, 'teamA' | 'teamB' | 'scoreA' | 'scoreB'>> & StandingMatch {
    return m.status === 'played' && !!m.teamA && !!m.teamB && m.scoreA !== undefined && m.scoreB !== undefined;
}

function tally(rows: Map<string, StandingRow>, matches: StandingMatch[], rules: ScoringRules) {
    for (const m of matches) {
        if (!isCounted(m)) continue;
        const a = rows.get(m.teamA);
        const b = rows.get(m.teamB);
        if (!a || !b) continue;
        a.played++; b.played++;
        a.scored += m.scoreA; a.conceded += m.scoreB;
        b.scored += m.scoreB; b.conceded += m.scoreA;
        if (m.scoreA > m.scoreB) { a.won++; b.lost++; }
        else if (m.scoreB > m.scoreA) { b.won++; a.lost++; }
        else { a.drawn++; b.drawn++; }
    }
    for (const row of rows.values()) {
        row.diff = row.scored - row.conceded;
        row.points = rules.rankBy === 'scored'
            ? row.scored
            : row.won * rules.winPoints + row.drawn * rules.drawPoints + row.lost * rules.lossPoints;
    }
}

/**
 * What decides a place, highest first, in two parts with head-to-head between
 * them. Sueca by points scored: points, wins, difference, then head-to-head.
 * League points (futsal, petanca…): points, then head-to-head, then
 * difference, scored and wins, as most regulations order it.
 */
function primary(row: StandingRow, rules: ScoringRules): number[] {
    return rules.rankBy === 'scored' ? [row.points, row.won, row.diff] : [row.points];
}

function secondary(row: StandingRow, rules: ScoringRules): number[] {
    return rules.rankBy === 'scored' ? [] : [row.diff, row.scored, row.won];
}

function compareNumbers(x: number[], y: number[]): number {
    for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return y[i] - x[i];
    return 0;
}

/** Points two or more level teams took off each other; the usual next tie-break. */
function headToHead(ids: string[], matches: StandingMatch[], rules: ScoringRules): Map<string, number> {
    const set = new Set(ids);
    const mini = new Map(ids.map((id) => [id, emptyRow({ id, name: id })]));
    tally(mini, matches.filter((m) => m.teamA && m.teamB && set.has(m.teamA) && set.has(m.teamB)), rules);
    return new Map([...mini].map(([id, row]) => [id, row.points * 100000 + row.diff]));
}

/**
 * Builds and orders the table. Withdrawn teams go to the bottom whatever
 * their numbers; their unplayed matches are void and do not count.
 */
export function computeStandings(teams: StandingTeam[], matches: StandingMatch[], rules: ScoringRules): StandingRow[] {
    const rows = new Map(teams.map((t) => [t.id, emptyRow(t)]));
    tally(rows, matches, rules);
    const list = [...rows.values()];
    const groupsOfLevel = new Map<string, string[]>();
    for (const row of list) {
        const key = primary(row, rules).join('|');
        groupsOfLevel.set(key, [...(groupsOfLevel.get(key) ?? []), row.teamId]);
    }
    const h2h = new Map<string, number>();
    for (const ids of groupsOfLevel.values()) {
        if (ids.length < 2) continue;
        for (const [id, value] of headToHead(ids, matches, rules)) h2h.set(id, value);
    }
    const key = (row: StandingRow) => [row.withdrawn ? 0 : 1, ...primary(row, rules), h2h.get(row.teamId) ?? 0, ...secondary(row, rules)];
    list.sort((x, y) => compareNumbers(key(x), key(y)) || x.name.localeCompare(y.name, 'pt'));
    list.forEach((row, i) => {
        const prev = list[i - 1];
        row.rank = prev && compareNumbers(key(prev), key(row)) === 0 ? prev.rank : i + 1;
    });
    return list;
}

/** Matches still to play in a set (scheduled or postponed; byes and void ones do not count). */
export function pendingCount(matches: StandingMatch[]): number {
    return matches.filter((m) => m.status === 'scheduled' || m.status === 'postponed').length;
}

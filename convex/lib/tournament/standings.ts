/**
 * The table: games, wins, draws, losses, points for and against, and the
 * order with its tie-breaks. The same function feeds the backoffice, the
 * public page and the printouts, so the three never disagree.
 */

import type { ScoringRules } from './rules';
import { cleanTieBreaks, lotOf, type TieBreak } from './tieBreaks';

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
    /** Set on a walkover (a void match someone won because the other side left). */
    winner?: string;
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
    /** Rounds won without an opponent (odd numbers, or an opponent who left). */
    byes: number;
    /** Difference leaving out the worst, or the best, single match. */
    diffNoWorst: number;
    diffNoBest: number;
    /** Wins of everyone this team met, and the sum of their Buchholz. */
    buchholz: number;
    buchholzFine: number;
}

function emptyRow(team: StandingTeam): StandingRow {
    return { teamId: team.id, name: team.name, played: 0, won: 0, drawn: 0, lost: 0, scored: 0, conceded: 0, diff: 0, points: 0, rank: 0, withdrawn: team.withdrawn ?? false, byes: 0, diffNoWorst: 0, diffNoBest: 0, buchholz: 0, buchholzFine: 0 };
}

function isCounted(m: StandingMatch): m is Required<Pick<StandingMatch, 'teamA' | 'teamB' | 'scoreA' | 'scoreB'>> & StandingMatch {
    return m.status === 'played' && !!m.teamA && !!m.teamB && m.scoreA !== undefined && m.scoreB !== undefined;
}

/**
 * A round won without playing: an exempt team, or the opponent of one that
 * left. Only the "rounds" format writes a score on these (13–7), which is what
 * makes them count; the byes of a bracket have none and stay out of any table.
 */
export function freeWin(m: StandingMatch): { teamId: string; scored: number; conceded: number } | null {
    if (m.scoreA === undefined || m.scoreB === undefined || !m.winner) return null;
    if (m.status !== 'bye' && m.status !== 'void') return null;
    const [scored, conceded] = m.winner === m.teamA ? [m.scoreA, m.scoreB] : [m.scoreB, m.scoreA];
    return { teamId: m.winner, scored, conceded };
}

function tally(rows: Map<string, StandingRow>, matches: StandingMatch[], rules: ScoringRules) {
    const margins = new Map<string, number[]>([...rows.keys()].map((id) => [id, []]));
    for (const m of matches) {
        const free = freeWin(m);
        const lucky = free && rows.get(free.teamId);
        if (free && lucky) {
            lucky.played++; lucky.won++; lucky.byes++;
            lucky.scored += free.scored; lucky.conceded += free.conceded;
            margins.get(free.teamId)?.push(free.scored - free.conceded);
        }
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
        margins.get(m.teamA)?.push(m.scoreA - m.scoreB);
        margins.get(m.teamB)?.push(m.scoreB - m.scoreA);
    }
    for (const row of rows.values()) {
        row.diff = row.scored - row.conceded;
        const list = margins.get(row.teamId) ?? [];
        row.diffNoWorst = row.diff - (list.length ? Math.min(...list) : 0);
        row.diffNoBest = row.diff - (list.length ? Math.max(...list) : 0);
        row.points = rules.rankBy === 'scored'
            ? row.scored
            : row.won * rules.winPoints + row.drawn * rules.drawPoints + row.lost * rules.lossPoints;
    }
}

/**
 * Buchholz: the wins of every opponent met (a draw is half). A round won
 * without an opponent counts as one with the team's own number of wins (the
 * virtual opponent chess uses), so an exempt round neither helps nor hurts.
 */
function addBuchholz(rows: Map<string, StandingRow>, matches: StandingMatch[]) {
    const sum = (own: (row: StandingRow) => number) => {
        const totals = new Map<string, number>();
        const add = (to: string, value: number) => totals.set(to, (totals.get(to) ?? 0) + value);
        for (const m of matches) {
            const free = freeWin(m);
            const lucky = free && rows.get(free.teamId);
            if (lucky) add(lucky.teamId, own(lucky));
            const a = isCounted(m) ? rows.get(m.teamA) : undefined;
            const b = isCounted(m) ? rows.get(m.teamB) : undefined;
            if (a && b) { add(a.teamId, own(b)); add(b.teamId, own(a)); }
        }
        return totals;
    };
    const first = sum((row) => row.won + row.drawn / 2);
    for (const row of rows.values()) row.buchholz = first.get(row.teamId) ?? 0;
    const second = sum((row) => row.buchholz);
    for (const row of rows.values()) row.buchholzFine = second.get(row.teamId) ?? 0;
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

/** Splits one group of level teams by a number, best first; teams with the same number stay together. */
function splitBy(level: StandingRow[], value: (row: StandingRow) => number): StandingRow[][] {
    const values = [...new Set(level.map(value))].sort((x, y) => y - x);
    return values.map((v) => level.filter((row) => value(row) === v));
}

/** True when every pair of these teams has a result between them. */
function allMet(ids: string[], matches: StandingMatch[]): boolean {
    const set = new Set(ids);
    const met = new Set(matches.filter((m) => isCounted(m) && set.has(m.teamA) && set.has(m.teamB)).map((m) => [m.teamA, m.teamB].sort().join('|')));
    return met.size === (ids.length * (ids.length - 1)) / 2;
}

/**
 * Head-to-head only decides when all the level teams met: with a few rounds
 * each, two of them may never have played, and half a comparison is unfair.
 * Teams it leaves level are compared again among themselves.
 */
function splitByHeadToHead(level: StandingRow[], matches: StandingMatch[], rules: ScoringRules): StandingRow[][] {
    const ids = level.map((row) => row.teamId);
    if (level.length < 2 || !allMet(ids, matches)) return [level];
    const mini = headToHead(ids, matches, rules);
    const parts = splitBy(level, (row) => mini.get(row.teamId) ?? 0);
    return parts.length === 1 ? parts : parts.flatMap((part) => splitByHeadToHead(part, matches, rules));
}

const TIE_VALUE: Record<Exclude<TieBreak, 'headToHead'>, (row: StandingRow) => number> = {
    wins: (row) => row.won,
    diff: (row) => row.diff,
    diffNoWorst: (row) => row.diffNoWorst,
    diffNoBest: (row) => row.diffNoBest,
    scored: (row) => row.scored,
    buchholz: (row) => row.buchholz,
    buchholzFine: (row) => row.buchholzFine,
    draw: (row) => lotOf(row.teamId),
};

/** The order the board chose: points first, then each tie-break only inside the teams still level. */
function orderByTieBreaks(rows: StandingRow[], matches: StandingMatch[], rules: ScoringRules, tieBreaks: TieBreak[]): StandingRow[] {
    let level = splitBy(rows, (row) => (row.withdrawn ? 0 : 1)).flatMap((part) => splitBy(part, (row) => row.points));
    for (const key of tieBreaks) {
        level = level.flatMap((part) => (key === 'headToHead' ? splitByHeadToHead(part, matches, rules) : splitBy(part, TIE_VALUE[key])));
    }
    const out: StandingRow[] = [];
    for (const part of level) {
        const rank = out.length + 1;
        for (const row of part.sort((x, y) => x.name.localeCompare(y.name, 'pt'))) out.push(Object.assign(row, { rank }));
    }
    return out;
}

/** The order used when no tie-breaks were chosen: the usual one of each kind of table. */
function orderByDefault(list: StandingRow[], matches: StandingMatch[], rules: ScoringRules): StandingRow[] {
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

/**
 * Builds and orders the table. Withdrawn teams go to the bottom whatever
 * their numbers; their unplayed matches are void and do not count.
 */
export function computeStandings(teams: StandingTeam[], matches: StandingMatch[], rules: ScoringRules): StandingRow[] {
    const rows = new Map(teams.map((t) => [t.id, emptyRow(t)]));
    tally(rows, matches, rules);
    addBuchholz(rows, matches);
    const list = [...rows.values()];
    return rules.tieBreaks ? orderByTieBreaks(list, matches, rules, cleanTieBreaks(rules.tieBreaks)) : orderByDefault(list, matches, rules);
}

/** Matches still to play in a set (scheduled or postponed; byes and void ones do not count). */
export function pendingCount(matches: StandingMatch[]): number {
    return matches.filter((m) => m.status === 'scheduled' || m.status === 'postponed').length;
}

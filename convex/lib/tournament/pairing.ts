/**
 * Who meets whom in the "rounds" format, where nobody plays everybody. Random:
 * every round is drawn at once, as the first rounds of a round robin over a
 * shuffled list, so nobody can meet twice. Swiss: one round at a time, teams
 * with the same results against each other. Pure, with the source of chance
 * passed in, so the tests can replay any draw.
 */

import { maximumMatching } from './matching';
import { roundRobin, shuffle, type Pairing, type Round } from './schedule';

export type Random = () => number;

/** How many rounds fit without anyone meeting twice: everybody else once, plus a rest with odd numbers. */
export function maxRounds(teamCount: number): number {
    if (teamCount < 2) return 0;
    return teamCount % 2 === 0 ? teamCount - 1 : teamCount;
}

/** The rounds that will really be played: the number asked for, or as many as fit. */
export function effectiveRounds(roundCount: number, teamCount: number): number {
    return Math.min(Math.max(1, roundCount), maxRounds(teamCount));
}

export function randomRounds(order: string[], roundCount: number): Round[] {
    return roundRobin(order).slice(0, effectiveRounds(roundCount, order.length));
}

export const pairKey = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`);

export interface SwissHistory {
    /** Times each pair has met, by `pairKey`. */
    met: Map<string, number>;
    /** Rounds each team has sat out. */
    byes: Map<string, number>;
}

export function historyOf(matches: { teamA?: string; teamB?: string; status: string }[]): SwissHistory {
    const met = new Map<string, number>();
    const byes = new Map<string, number>();
    for (const m of matches) {
        if (m.teamA && m.teamB) met.set(pairKey(m.teamA, m.teamB), (met.get(pairKey(m.teamA, m.teamB)) ?? 0) + 1);
        else if (m.status === 'bye' && m.teamA) byes.set(m.teamA, (byes.get(m.teamA) ?? 0) + 1);
    }
    return { met, byes };
}

/** How many of these teams would be left without a new opponent, at best. */
function leftOver(ids: string[], met: SwissHistory['met']): number {
    const fresh = ids.map((a) => ids.map((b) => a !== b && !met.has(pairKey(a, b))));
    // Each one still has half the others to meet: everybody can be paired (Dirac), no need to search
    if (ids.length % 2 === 0 && fresh.every((row) => row.filter(Boolean).length * 2 >= ids.length)) return 0;
    return maximumMatching(fresh).filter((mate) => mate < 0).length;
}

/** With an odd count: nobody sits out twice while someone has not; among those, the lowest placed. */
function chooseBye(order: string[], history: SwissHistory): string {
    const times = (id: string) => history.byes.get(id) ?? 0;
    const fewest = Math.min(...order.map(times));
    const candidates = [...order].reverse().filter((id) => times(id) === fewest);
    let best = { id: candidates[0], left: Infinity };
    for (const id of candidates) {
        const left = leftOver(order.filter((x) => x !== id), history.met);
        if (left < best.left) best = { id, left };
        if (left === 0) break;
    }
    return best.id;
}

/**
 * One Swiss round for teams listed best first. From the top, each team takes
 * the nearest one below it that it has not met, as long as the rest can still
 * be paired; matches are only repeated when there is no other way, and then
 * the ones repeated least.
 */
export function swissRound(order: string[], history: SwissHistory): { pairs: Pairing[]; bye?: string } {
    const bye = order.length % 2 === 1 ? chooseBye(order, history) : undefined;
    let left = order.filter((id) => id !== bye);
    let budget = leftOver(left, history.met);
    const pairs: Pairing[] = [];
    while (left.length) {
        const [top, ...rest] = left;
        const times = (id: string) => history.met.get(pairKey(top, id)) ?? 0;
        // The sort is stable: among those met as often, the order of the table stays
        const nearest = [...rest].sort((a, b) => times(a) - times(b));
        const pick = nearest.find((id) => {
            const after = leftOver(rest.filter((x) => x !== id), history.met);
            return after + (times(id) ? 2 : 0) <= budget;
        }) ?? nearest[0];
        left = rest.filter((x) => x !== pick);
        budget = leftOver(left, history.met);
        pairs.push(pairs.length % 2 === 0 ? { a: top, b: pick } : { a: pick, b: top });
    }
    return { pairs, bye };
}

/** Best first by points, and drawn by lot among teams with the same: the pairing is a draw, not a ranking. */
export function swissOrder(rows: { teamId: string; points: number }[], random: Random): string[] {
    return shuffle(rows, random).sort((a, b) => b.points - a.points).map((r) => r.teamId);
}

export type Meeting = [string | undefined, string | undefined];

/**
 * Swaps places in a drawn order while that lowers the number of clashes (two
 * teams of the same club, or of the same group, about to meet). One swap at a
 * time is enough: a clash can always be undone while any pair is free of it.
 * Places before `from` stay as they are.
 */
export function reduceClashes(order: string[], meetings: (order: string[]) => Meeting[], clash: (a?: string, b?: string) => boolean, from = 0): string[] {
    const out = [...order];
    const count = () => meetings(out).filter(([a, b]) => clash(a, b)).length;
    const swap = (i: number, j: number) => { [out[i], out[j]] = [out[j], out[i]]; };
    let best = count();
    const improve = (): boolean => {
        const stuck = new Set(meetings(out).filter(([a, b]) => clash(a, b)).flat());
        for (let i = from; i < out.length; i++) {
            if (!stuck.has(out[i])) continue;
            for (let j = from; j < out.length; j++) {
                if (i === j) continue;
                swap(i, j);
                const now = count();
                if (now < best) {
                    best = now;
                    return true;
                }
                swap(i, j);
            }
        }
        return false;
    };
    while (best > 0 && improve());
    return out;
}

/** "Clube Sul", "clube  sul" and "CLUBE SUL" are one club; an empty name is nobody's. */
export function clubKey(club: string | undefined): string {
    return (club ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/\s+/g, ' ').trim();
}

/** True for two teams under the same label (club, group); a team without one clashes with nobody. */
export function sharing(labels: Map<string, string | undefined>) {
    return (a?: string, b?: string): boolean => {
        const [x, y] = [a && labels.get(a), b && labels.get(b)];
        return Boolean(x) && x === y;
    };
}

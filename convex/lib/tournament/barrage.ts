/**
 * Pools of four with a decider ("barragem"), the usual first stage of petanca:
 *
 *   round 1   two matches
 *   round 2   the two winners meet, and the two losers meet
 *   round 3   the loser of the winners against the winner of the losers
 *
 * Two wins and you are through; two losses and you are out; one of each and
 * the decider settles it. A pool of three is a pool of four with an empty
 * seat: the first team waits for the winner of the others, and the loser of
 * that match goes straight to the decider.
 *
 * Slots: pool g uses g × 2 and g × 2 + 1. In round 2 the even slot is the
 * winners' match and the odd one the losers'.
 */

import { addMatch, type MatchState, type TournamentState } from './model';
import { groupName, splitIntoGroups } from './schedule';

export const BARRAGE_QUALIFIERS = 2;

/** Why this many teams cannot be split into pools of 4 and 3; null when they can. */
export function barrageError(teamCount: number): string | null {
    if (teamCount < 3) return 'Os grupos com barragem precisam de pelo menos 3 equipas.';
    if (teamCount === 5) return 'Com 5 equipas não dá para fazer grupos de 4 ou de 3. Junte mais uma equipa ou escolha outra forma de jogar em Regras.';
    return null;
}

export const barrageGroupCount = (teamCount: number) => Math.ceil(teamCount / 4);

/** Pools of 4, with as many of 3 as needed. */
export function barrageGroups<T extends string>(ids: T[]): T[][] {
    return splitIntoGroups(ids, barrageGroupCount(ids.length));
}

/** Matches of a pool of 4 (five) or of 3 (three). */
export const barrageMatchCount = (size: number) => (size === 4 ? 5 : 3);

/** Adds the matches of every pool: the first round with its teams, the others waiting for them. */
export function addBarrageGroups(state: TournamentState, groups: string[][]) {
    groups.forEach((ids, g) => {
        const base = { stage: 'group' as const, group: groupName(g) };
        // Listed strongest first (a seeded draw), the first and the second only meet in round 2
        const [first, second, third, fourth] = ids;
        const [even, odd] = [g * 2, g * 2 + 1];
        if (fourth) addMatch(state, { ...base, round: 1, slot: even, teamA: first, teamB: fourth, status: 'scheduled' });
        else addMatch(state, { ...base, round: 1, slot: even, teamA: first, winner: first, status: 'bye' });
        addMatch(state, { ...base, round: 1, slot: odd, teamA: second, teamB: third, status: 'scheduled' });
        addMatch(state, { ...base, round: 2, slot: even, teamA: fourth ? undefined : first, status: 'scheduled' });
        addMatch(state, { ...base, round: 2, slot: odd, status: fourth ? 'scheduled' : 'bye' });
        addMatch(state, { ...base, round: 3, slot: even, status: 'scheduled' });
    });
}

export interface BarrageFeed { round: number; slot: number; side: 'A' | 'B'; takes: 'winner' | 'loser' }

/** Where the winner and the loser of a pool match play next. */
export function barrageFeeds(match: Pick<MatchState, 'round' | 'slot'>): BarrageFeed[] {
    const even = match.slot - (match.slot % 2);
    const winnersSide = match.slot % 2 === 0;
    if (match.round === 1) {
        const side = winnersSide ? 'A' : 'B';
        return [
            { round: 2, slot: even, side, takes: 'winner' },
            { round: 2, slot: even + 1, side, takes: 'loser' },
        ];
    }
    if (match.round === 2) return [{ round: 3, slot: even, side: winnersSide ? 'A' : 'B', takes: winnersSide ? 'loser' : 'winner' }];
    return [];
}

/** Places 1 to 4 of a pool as far as they are known. */
export function barragePlaces(matches: MatchState[], group: string): (string | undefined)[] {
    const at = (round: number, odd: number) => matches.find((m) => m.stage === 'group' && m.group === group && m.round === round && m.slot % 2 === odd);
    const loser = (m: MatchState | undefined) => (m?.winner ? (m.winner === m.teamA ? m.teamB : m.teamA) : undefined);
    const [winners, losers, decider] = [at(2, 0), at(2, 1), at(3, 0)];
    return [winners?.winner, decider?.winner, loser(decider), losers?.status === 'bye' ? undefined : loser(losers)];
}

export const BARRAGE_ROUND_LABEL: Record<number, string> = {
    1: 'Grupos · 1.º jogo',
    2: 'Grupos · 2.º jogo',
    3: 'Grupos · barragem',
};

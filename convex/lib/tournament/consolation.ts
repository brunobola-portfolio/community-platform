/**
 * The brackets for those who lose, so nobody goes home after one match.
 *
 * Consolation ("consolação"):
 * - After rounds or groups: everyone who did not reach the final stage.
 * - In a straight knockout: whoever loses the first match they play there.
 *
 * Complementary ("complementar"): whoever loses the first match they play in
 * the consolation, whatever the format.
 *
 * "The first match they play" is the first round, plus the second for teams
 * that were exempt from the first (with 9 teams, one real first-round match
 * would give a bracket of one). Semi-finalists never go: they play for their
 * places. A walkover does not add that second round: those who already lost
 * would wait for it.
 *
 * Each is a bracket of its own, drawn once, with its own places, and never
 * changes the places of the main one.
 */

import { knockoutRoundTotal } from './bracket';
import { isPending, stageOf, type TournamentState } from './model';
import type { BracketStage, SideStage } from './rules';

/** The bracket whose early losers fill each side bracket. */
export const FILLED_FROM: Record<SideStage, BracketStage> = { consolation: 'knockout', complementary: 'consolation' };

/** Rounds of a bracket whose losers may go to the next one; 0 when it is too small. */
export function firstMatchRounds(state: Pick<TournamentState, 'matches'>, stage: BracketStage): number {
    const bracket = stageOf(state, stage);
    const exempt = bracket.some((m) => m.round === 1 && !m.thirdPlace && m.status === 'bye');
    return Math.max(0, Math.min(exempt ? 2 : 1, knockoutRoundTotal(bracket) - 2));
}

/** Teams that lost the first match they played in a bracket; meaningful once those rounds are over. */
export function firstMatchLosers(state: TournamentState, stage: BracketStage): string[] {
    const rounds = firstMatchRounds(state, stage);
    const bracket = stageOf(state, stage);
    const won = new Set(bracket.filter((m) => m.status === 'played').map((m) => m.winner));
    const out: string[] = [];
    for (const m of bracket) {
        if (m.round > rounds || m.thirdPlace || m.status !== 'played' || !m.winner) continue;
        const loser = m.winner === m.teamA ? m.teamB : m.teamA;
        const team = state.teams.find((t) => t._id === loser);
        if (team && !team.withdrawn && !won.has(team._id)) out.push(team._id);
    }
    return out;
}

/** Is this side bracket drawn from the losers of another? After groups or rounds, the consolation comes with the final stage. */
export function drawnFromLosers(state: Pick<TournamentState, 'rules'>, side: SideStage): boolean {
    const { consolation, complementary, format } = state.rules;
    return side === 'consolation' ? Boolean(consolation) && format === 'knockout' : Boolean(consolation && complementary);
}

/** True when everything a side bracket waits for is over and there are teams to fill it. */
export function sideDrawDue(state: TournamentState, side: SideStage): boolean {
    if (!drawnFromLosers(state, side) || stageOf(state, side).length) return false;
    const from = FILLED_FROM[side];
    const rounds = firstMatchRounds(state, from);
    if (!rounds) return false;
    const early = stageOf(state, from).filter((m) => m.round <= rounds && !m.thirdPlace);
    if (Math.max(...early.map((m) => m.round)) < rounds || early.some(isPending)) return false;
    return firstMatchLosers(state, from).length >= 2;
}

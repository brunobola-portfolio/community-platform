/**
 * The second bracket, so nobody goes home after one match.
 *
 * - After rounds or groups: everyone who did not reach the final stage.
 * - In a straight knockout: whoever loses the first match they play. That is
 *   the first round, plus the second for teams that were exempt from the first
 *   (with 9 teams, one real first-round match would give a consolation of one).
 *   Semi-finalists never go: they play for the podium. A walkover does not add
 *   that second round: those who already lost would wait for it.
 *
 * It is a bracket of its own, drawn once, without a 3rd place match, and never
 * changes the places of the main one.
 */

import { knockoutRoundTotal } from './bracket';
import { isPending, stageOf, type TournamentState } from './model';

/** Knockout rounds whose losers may go to the consolation; 0 when the bracket is too small. */
export function consolationRounds(state: Pick<TournamentState, 'matches'>): number {
    const knockout = stageOf(state, 'knockout');
    const exempt = knockout.some((m) => m.round === 1 && !m.thirdPlace && m.status === 'bye');
    return Math.max(0, Math.min(exempt ? 2 : 1, knockoutRoundTotal(knockout) - 2));
}

/** Teams that lost the first match they played; meaningful once those rounds are over. */
export function knockoutConsolationTeams(state: TournamentState): string[] {
    const rounds = consolationRounds(state);
    const knockout = stageOf(state, 'knockout');
    const won = new Set(knockout.filter((m) => m.status === 'played').map((m) => m.winner));
    const out: string[] = [];
    for (const m of knockout) {
        if (m.round > rounds || m.thirdPlace || m.status !== 'played' || !m.winner) continue;
        const loser = m.winner === m.teamA ? m.teamB : m.teamA;
        const team = state.teams.find((t) => t._id === loser);
        if (team && !team.withdrawn && !won.has(team._id)) out.push(team._id);
    }
    return out;
}

/** True when a straight knockout is ready to have its consolation drawn. */
export function consolationDue(state: TournamentState): boolean {
    if (!state.rules.consolation || state.rules.format !== 'knockout' || stageOf(state, 'consolation').length) return false;
    const rounds = consolationRounds(state);
    if (!rounds) return false;
    const early = stageOf(state, 'knockout').filter((m) => m.round <= rounds && !m.thirdPlace);
    if (Math.max(...early.map((m) => m.round)) < rounds || early.some(isPending)) return false;
    return knockoutConsolationTeams(state).length >= 2;
}

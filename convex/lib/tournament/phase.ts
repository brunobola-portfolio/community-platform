/**
 * Where a tournament stands: what is left to play, what is waiting to be drawn
 * and whether it can be closed. The header, the buttons, the server and the
 * public page all ask here, so none of them can disagree.
 */

import { knockoutRoundTotal, roundName } from './bracket';
import { FILLED_FROM, firstMatchLosers, sideDrawDue } from './consolation';
import { planOf } from './estimate';
import { knockoutRoundToDraw, roundsToDraw } from './draw';
import { activeTeams, isPending, stageOf, type TournamentState } from './model';
import { SIDE_LABEL, SIDE_STAGES, type SideStage } from './rules';

export type NextDraw =
    | { kind: 'round'; round: number; label: string }
    | { kind: 'knockout'; label: string }
    | { kind: 'knockoutRound'; round: number; label: string }
    | { kind: SideStage; teams: number; label: string };

export interface Phase {
    pending: number;
    /** Draws that can be made now; the tournament cannot end while there is one. */
    draws: NextDraw[];
    canFinish: boolean;
    /** Matches not drawn yet that are sure to come, for "faltam N jogos". */
    undrawn: number;
}

/** True when a final stage has still to come out of the groups or the rounds. */
export function awaitsKnockout(state: TournamentState): boolean {
    const { rules } = state;
    if (rules.format !== 'groups' && !(rules.format === 'rounds' && rules.qualifiers !== 0)) return false;
    return !stageOf(state, 'knockout').length && activeTeams(state).length >= 2;
}

/**
 * Matches of the final stage while it does not exist yet, for the formats that
 * announce them before the draw: the count on the header has to be the same.
 */
function finalStageMatches(state: TournamentState): number {
    const barrage = state.rules.format === 'groups' && state.rules.groupMode === 'barrage';
    if (!awaitsKnockout(state) || (!barrage && state.rules.format !== 'rounds')) return 0;
    const plan = planOf(state.rules, barrage ? state.teams.length : activeTeams(state).length);
    return [...plan.final, ...plan.consolation].reduce((sum, n) => sum + n, 0);
}

/** Matches of draws still to come: Swiss rounds, the final stage and knockout rounds drawn again. */
export function undrawnMatches(state: TournamentState): number {
    const ahead = roundsToDraw(state) * Math.floor(activeTeams(state).length / 2) + finalStageMatches(state);
    if (!state.rules.redraw) return ahead;
    const knockout = stageOf(state, 'knockout');
    if (!knockout.length) return ahead;
    const last = Math.max(...knockout.map((m) => m.round));
    const total = knockoutRoundTotal(knockout);
    if (last >= total) return ahead;
    // One round of k matches leaves k/2 + k/4 + … + 1 = k - 1 to come, and perhaps the one for 3rd place
    const current = knockout.filter((m) => m.round === last);
    const semis = last === total - 1 ? current : undefined;
    const third = state.rules.thirdPlace && (!semis || semis.every((m) => m.teamA && m.teamB)) ? 1 : 0;
    return ahead + current.length - 1 + third;
}

export function phaseOf(state: TournamentState): Phase {
    const pending = state.matches.filter(isPending).length;
    const draws: NextDraw[] = [];
    if (state.matches.length) {
        const rounds = roundsToDraw(state);
        if (rounds && !pending) {
            const round = Math.max(...stageOf(state, 'league').map((m) => m.round)) + 1;
            draws.push({ kind: 'round', round, label: `${round}.ª jornada` });
        } else if (!pending && awaitsKnockout(state)) draws.push({ kind: 'knockout', label: 'fase final' });
        const next = knockoutRoundToDraw(state);
        if (next !== null) draws.push({ kind: 'knockoutRound', round: next, label: roundName(next, knockoutRoundTotal(stageOf(state, 'knockout'))) });
        for (const side of SIDE_STAGES) {
            if (sideDrawDue(state, side)) draws.push({ kind: side, teams: firstMatchLosers(state, FILLED_FROM[side]).length, label: SIDE_LABEL[side].toLowerCase() });
        }
    }
    return { pending, draws, canFinish: state.matches.length > 0 && pending === 0 && draws.length === 0, undrawn: state.matches.length ? undrawnMatches(state) : 0 };
}

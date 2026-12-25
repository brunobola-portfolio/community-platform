/**
 * A team leaves mid-tournament, or comes back because it was a mistake. What
 * is taken back is exactly what leaving did: matches the board had marked as
 * not to be played stay that way, and nobody loses a match already played.
 */

import { propagate, settleWalkover, undoLaterDraws } from './engine';
import { RuleError, isPending, stageOf, type MatchState, type TeamState, type TournamentState } from './model';
import { qualifiersPerTable } from './qualify';
import { byeScore, isBracketStage, needsWinner } from './rules';
import { tournamentTables } from './tables';

const isBracket = (m: MatchState) => isBracketStage(m.stage);
const isOut = (state: TournamentState, id: string | undefined) => Boolean(state.teams.find((t) => t._id === id)?.withdrawn);
const NO_RESULT = { scoreA: undefined, scoreB: undefined, winner: undefined, startedAt: undefined };

/**
 * In the "rounds" format everyone plays the same number of matches, so the
 * opponent of a team that left is not robbed of one: it wins the round like an
 * exempt team. Worked out again from who is in, whichever way it changed.
 */
function settleRound(state: TournamentState, match: MatchState) {
    const [outA, outB] = [isOut(state, match.teamA), isOut(state, match.teamB)];
    if (!outA && !outB) return Object.assign(match, { ...NO_RESULT, status: 'scheduled' });
    if (outA && outB) return Object.assign(match, { ...NO_RESULT, status: 'void' });
    const { won, lost } = byeScore(state.rules.scoring);
    return Object.assign(match, { ...NO_RESULT, status: 'void', winner: outA ? match.teamB : match.teamA, scoreA: outA ? lost : won, scoreB: outA ? won : lost });
}

/**
 * Did the team that left get as far as its exempt round? Somebody must have
 * played it, and the team its own matches before it: with free courts the
 * quicker teams start a round while others still owe the one before.
 */
function reachedExempt(state: TournamentState, bye: MatchState): boolean {
    const stage = stageOf(state, bye.stage);
    const owed = stage.some((m) => m.round < bye.round && m.teamB && !m.skipped && m.status !== 'played'
        && (m.teamA === bye.teamA || m.teamB === bye.teamA) && !isOut(state, m.teamA === bye.teamA ? m.teamB : m.teamA));
    return !owed && stage.some((m) => m.round === bye.round && m.status === 'played');
}

/** The exempt round of a team: won if it was there for it, nobody's if the team left before. */
function settleExempt(state: TournamentState, match: MatchState) {
    if (isOut(state, match.teamA)) {
        if (match.status === 'bye' && !reachedExempt(state, match)) Object.assign(match, { ...NO_RESULT, status: 'void' });
        return;
    }
    const { won, lost } = byeScore(state.rules.scoring);
    Object.assign(match, { status: 'bye', winner: match.teamA, scoreA: won, scoreB: lost });
}

/** A match of the groups or the rounds, once the team left or returned. */
function settleFirstStage(state: TournamentState, match: MatchState, team: TeamState) {
    if (match.skipped || match.status === 'played') return;
    if (needsWinner(state.rules, match.stage)) {
        if (team.withdrawn) settleWalkover(state, match);
        else if (match.status === 'void') reopen(state, match, team._id);
        return;
    }
    if (state.rules.format === 'rounds') {
        if (match.teamA && match.teamB) settleRound(state, match);
        else settleExempt(state, match);
        return;
    }
    if (team.withdrawn) {
        if (isPending(match)) Object.assign(match, { status: 'void', startedAt: undefined });
    } else if (match.status === 'void' && !isOut(state, match.teamA) && !isOut(state, match.teamB)) match.status = 'scheduled';
}

/** A walkover that is one no more. If the other side left too, it is settled again the other way round. */
function reopen(state: TournamentState, match: MatchState, teamId: string): boolean {
    // Won because the opponent left: its return changes nothing
    if (match.winner === teamId) return false;
    const undone = undoLaterDraws(state, match);
    propagate(state, match);
    Object.assign(match, { status: 'scheduled', winner: undefined });
    settleWalkover(state, match);
    return undone;
}

function reopenBracket(state: TournamentState, match: MatchState, teamId: string): boolean {
    try {
        return reopen(state, match, teamId);
    } catch (error) {
        if (!(error instanceof RuleError)) throw error;
        throw new RuleError('Já se jogou depois desta desistência, na ronda seguinte, na consolação ou na complementar. Anule primeiro esse resultado e volte a carregar em «Voltou».');
    }
}

/** True when the final stage was made without this team and its return would contradict who went through. */
function missedFinalStage(state: TournamentState, team: TeamState): boolean {
    const inBracket = new Set(state.matches.filter(isBracket).flatMap((m) => [m.teamA, m.teamB]));
    if (inBracket.has(team._id)) return false;
    if (stageOf(state, 'consolation').length) return true;
    const leftMatches = state.matches.some((m) => m.status === 'void' && !m.skipped && (m.teamA === team._id || m.teamB === team._id)
        && m.winner !== team._id && !isOut(state, m.teamA === team._id ? m.teamB : m.teamA));
    if (leftMatches) return true;
    // It played everything: would it have been among the ones that went through?
    const then = state.teams.map((t) => (t === team || inBracket.has(t._id) ? { ...t, withdrawn: undefined } : t));
    const table = tournamentTables(state.rules, then, state.matches).find((t) => t.rows.some((r) => r.teamId === team._id));
    const place = table?.rows.filter((r) => !r.withdrawn).findIndex((r) => r.teamId === team._id) ?? -1;
    return place >= 0 && place < qualifiersPerTable(state.rules);
}

/**
 * Results stay. League and group matches still to play are void; in "rounds"
 * the opponent gets the win of an exempt team; where matches decide who goes
 * on, the opponent goes through. Once there is a final stage, the results it
 * was made from no longer change. `undone`: a later draw was taken back.
 */
export function setWithdrawn(state: TournamentState, teamId: string, withdrawn: boolean): { undone: boolean } {
    const team = state.teams.find((t) => t._id === teamId);
    if (!team) throw new RuleError('Equipa não encontrada.');
    if (Boolean(team.withdrawn) === withdrawn) return { undone: false };
    const finalStage = state.rules.format !== 'knockout' && stageOf(state, 'knockout').length > 0;
    if (!withdrawn && finalStage && missedFinalStage(state, team)) {
        throw new RuleError('A fase final já foi gerada sem esta equipa, por isso não pode voltar. Se ainda não houver resultados na fase final, use primeiro «Anular o último sorteio».');
    }
    team.withdrawn = withdrawn || undefined;
    let undone = false;
    for (const match of state.matches.filter((m) => m.teamA === teamId || m.teamB === teamId)) {
        // Gone with a draw taken back a moment ago
        if (!state.matches.includes(match)) continue;
        if (!isBracket(match)) {
            if (!finalStage) settleFirstStage(state, match, team);
        } else if (withdrawn) settleWalkover(state, match);
        else if (match.status === 'void') undone = reopenBracket(state, match, teamId) || undone;
    }
    return { undone };
}

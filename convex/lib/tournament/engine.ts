/**
 * Results and what they set in motion: the next match of a bracket or a pool,
 * walkovers, withdrawals, matches that will not be played. Everything works on
 * a copy of the tournament in memory; the server writes what changed. A
 * correction never leaves someone who lost still playing: when a later match
 * is already decided, it is refused with the reason.
 */

import { knockoutRoundTotal, nextPosition } from './bracket';
import { barrageFeeds } from './barrage';
import { consolationRounds } from './consolation';
import { RuleError, matchById, stageOf, type MatchState, type TournamentState } from './model';
import { byeScore, matchResultError, needsWinner, resultSide, type ResultInput } from './rules';

const FINISHED = 'O torneio está terminado. Carregue em «Reabrir» para corrigir.';

export function assertOpen(status: string) {
    if (status === 'finished') throw new RuleError(FINISHED);
}

interface Feed { match: MatchState; side: 'A' | 'B'; takes: 'winner' | 'loser' }

/** The matches a result sends teams to. With a new draw every round, nobody is sent anywhere until the draw. */
export function feedsOf(state: TournamentState, match: MatchState): Feed[] {
    if (match.stage === 'group' && state.rules.groupMode === 'barrage') {
        return barrageFeeds(match).flatMap((feed) => {
            const target = state.matches.find((m) => m.stage === 'group' && m.group === match.group && m.round === feed.round && m.slot === feed.slot);
            return target ? [{ match: target, side: feed.side, takes: feed.takes }] : [];
        });
    }
    if ((match.stage !== 'knockout' && match.stage !== 'consolation') || match.thirdPlace) return [];
    if (match.stage === 'knockout' && state.rules.redraw) return [];
    const bracket = stageOf(state, match.stage);
    const rounds = knockoutRoundTotal(bracket);
    const feeds: Feed[] = [];
    const next = nextPosition(match.round, match.slot, rounds);
    const nextMatch = next && bracket.find((m) => m.round === next.round && m.slot === next.slot && !m.thirdPlace);
    if (next && nextMatch) feeds.push({ match: nextMatch, side: next.side, takes: 'winner' });
    const third = match.round === rounds - 1 ? bracket.find((m) => m.thirdPlace) : undefined;
    if (third) feeds.push({ match: third, side: match.slot % 2 === 0 ? 'A' : 'B', takes: 'loser' });
    return feeds;
}

/**
 * Writes (or clears, with undefined) the teams a result sends on. Refuses when
 * a later match already has a result. A later match that was a walkover is
 * undone first and settled again with whoever arrives now.
 */
export function propagate(state: TournamentState, match: MatchState, winner?: string, loser?: string) {
    const feeds = feedsOf(state, match);
    for (const { match: later } of feeds) {
        if (later.status === 'played') {
            throw new RuleError(`Já há resultado no jogo seguinte do ${match.stage === 'group' ? 'grupo' : 'quadro'}. Anule primeiro esse resultado e depois corrija este.`);
        }
        if (later.status === 'void') {
            propagate(state, later, undefined, undefined);
            Object.assign(later, { status: 'scheduled', winner: undefined });
        }
    }
    for (const { match: later, side, takes } of feeds) {
        const team = takes === 'winner' ? winner : loser;
        if (side === 'A') later.teamA = team; else later.teamB = team;
        if (later.startedAt !== undefined) Object.assign(later, { startedAt: undefined, table: state.rules.freeTables ? undefined : later.table });
        // The empty seat of a pool of three: whoever arrives goes through without playing
        if (later.status === 'bye') {
            later.winner = team;
            propagate(state, later, team, undefined);
        }
    }
    for (const { match: later } of feeds) settleWalkover(state, later);
}

/**
 * A match still to play where a side has withdrawn: the other goes through
 * without playing, and so on up the bracket. Nothing happens while the
 * opponent is unknown; the result that brings one in settles it. If both left,
 * one of them is carried forward so the next opponent goes through too.
 */
export function settleWalkover(state: TournamentState, match: MatchState) {
    if ((match.status !== 'scheduled' && match.status !== 'postponed') || !match.teamA || !match.teamB) return;
    const out = (id: string) => Boolean(state.teams.find((t) => t._id === id)?.withdrawn);
    const [outA, outB] = [out(match.teamA), out(match.teamB)];
    if (!outA && !outB) return;
    const winner = outA && !outB ? match.teamB : match.teamA;
    const loser = winner === match.teamA ? match.teamB : match.teamA;
    Object.assign(match, { status: 'void', winner, startedAt: undefined });
    propagate(state, match, winner, loser);
}

/** The results a final stage was built from stay put once it exists. */
export function assertGroupsOpen(state: TournamentState) {
    if (stageOf(state, 'knockout').length) {
        throw new RuleError('A fase final já foi gerada a partir destes resultados. Para os mudar, use «Anular o último sorteio» (só enquanto a fase final não tiver resultados).');
    }
}

/**
 * Draws made from the outcome that is about to change: the next knockout round
 * when each round is drawn again, and the consolation bracket. Taken back if
 * nobody played them yet, refused otherwise. Returns true when one was undone.
 */
function undoLaterDraws(state: TournamentState, match: MatchState): boolean {
    if (match.stage !== 'knockout' || match.thirdPlace) return false;
    const later = state.rules.redraw ? stageOf(state, 'knockout').filter((m) => m.round > match.round) : [];
    if (later.some((m) => m.status === 'played')) {
        throw new RuleError('A ronda seguinte já foi sorteada e tem resultados. Anule primeiro esses resultados e depois corrija este.');
    }
    const consolation = state.rules.format === 'knockout' && match.round <= consolationRounds(state) ? stageOf(state, 'consolation') : [];
    if (consolation.some((m) => m.status === 'played')) {
        throw new RuleError('A consolação já tem resultados e depende deste jogo. Anule primeiro os resultados da consolação.');
    }
    const gone = new Set([...later, ...consolation]);
    state.matches = state.matches.filter((m) => !gone.has(m));
    return gone.size > 0;
}

/** Records or corrects a result; the winner moves on at once where there is somewhere to go. */
export function recordResult(state: TournamentState, id: string, input: ResultInput): { undone: boolean } {
    const match = matchById(state, id);
    if (match.status === 'bye' || match.status === 'void') throw new RuleError('Este jogo não se disputa (folga, desistência ou «Não se joga»).');
    if (!match.teamA || !match.teamB) throw new RuleError('Ainda não se sabe quem joga este jogo.');
    const bracket = match.stage === 'knockout' || match.stage === 'consolation';
    if (!bracket) assertGroupsOpen(state);
    const problem = matchResultError(state.rules, match.stage, input);
    if (problem) throw new RuleError(problem);
    const side = resultSide(input);
    const winner = side === 'A' ? match.teamA : side === 'B' ? match.teamB : undefined;
    const decides = needsWinner(state.rules, match.stage);
    let undone = false;
    if (decides && (winner !== match.winner || match.status !== 'played')) {
        undone = undoLaterDraws(state, match);
        propagate(state, match, winner, winner === match.teamA ? match.teamB : match.teamA);
    }
    Object.assign(match, { scoreA: input.scoreA, scoreB: input.scoreB, winner: decides ? winner : undefined, status: 'played' });
    return { undone };
}

/** Takes a result back: the match is to be played again. */
export function clearResult(state: TournamentState, id: string): { undone: boolean } {
    const match = matchById(state, id);
    if (match.status !== 'played') return { undone: false };
    if (match.stage !== 'knockout' && match.stage !== 'consolation') assertGroupsOpen(state);
    let undone = false;
    if (needsWinner(state.rules, match.stage)) {
        undone = undoLaterDraws(state, match);
        propagate(state, match, undefined, undefined);
    }
    Object.assign(match, { scoreA: undefined, scoreB: undefined, winner: undefined, status: 'scheduled', startedAt: undefined });
    if (state.rules.freeTables) match.table = undefined;
    return { undone };
}

/** "Não se joga": a league or group match that will not take place counts for nobody. */
export function setVoid(state: TournamentState, id: string, voided: boolean) {
    const match = matchById(state, id);
    if (match.stage === 'knockout' || match.stage === 'consolation') throw new RuleError('Um jogo da fase final precisa de um vencedor: lance o resultado ou registe a desistência.');
    if (needsWinner(state.rules, match.stage)) throw new RuleError('Num grupo com barragem cada jogo decide quem joga a seguir: lance o resultado ou registe a desistência.');
    assertGroupsOpen(state);
    if (voided) {
        if (match.status !== 'scheduled' && match.status !== 'postponed') throw new RuleError('Só um jogo por disputar pode ficar como «Não se joga».');
        Object.assign(match, { status: 'void', startedAt: undefined });
        return;
    }
    if (match.status !== 'void') return;
    const left = [match.teamA, match.teamB].some((t) => state.teams.find((x) => x._id === t)?.withdrawn);
    if (left) throw new RuleError('Uma das equipas desistiu. Para repor o jogo, desfaça primeiro a desistência em Equipas.');
    match.status = 'scheduled';
}

/**
 * In the "rounds" format everyone plays the same number of matches, so the
 * opponent of a team that left is not robbed of one: it wins the round like an
 * exempt team. Worked out again from who is in, whichever way it changed.
 */
function settleRound(state: TournamentState, match: MatchState) {
    const isIn = (id: string | undefined) => !state.teams.find((t) => t._id === id)?.withdrawn;
    const [inA, inB] = [isIn(match.teamA), isIn(match.teamB)];
    const none = { scoreA: undefined, scoreB: undefined, winner: undefined, startedAt: undefined };
    if (inA && inB) Object.assign(match, { ...none, status: 'scheduled' });
    else if (!inA && !inB) Object.assign(match, { ...none, status: 'void' });
    else {
        const { won, lost } = byeScore(state.rules.scoring);
        Object.assign(match, { ...none, status: 'void', winner: inA ? match.teamA : match.teamB, scoreA: inA ? won : lost, scoreB: inA ? lost : won });
    }
}

/**
 * A team leaves mid-tournament, or comes back. Its results stay. League and
 * group matches to play are void; in "rounds" the opponent gets the win of an
 * exempt team; where matches decide who goes on, the opponent goes through.
 */
export function setWithdrawn(state: TournamentState, teamId: string, withdrawn: boolean) {
    const team = state.teams.find((t) => t._id === teamId);
    if (!team) throw new RuleError('Equipa não encontrada.');
    const mine = state.matches.filter((m) => m.teamA === teamId || m.teamB === teamId);
    if (!withdrawn && stageOf(state, 'knockout').length && mine.some((m) => m.status === 'void')) {
        throw new RuleError('A fase final já foi gerada a partir destes resultados: a equipa não pode voltar.');
    }
    team.withdrawn = withdrawn || undefined;
    const rounds = state.rules.format === 'rounds';
    for (const match of mine) {
        const decides = needsWinner(state.rules, match.stage);
        if (withdrawn) {
            if (match.status !== 'scheduled' && match.status !== 'postponed') {
                // Already a win for this team because the other left: nobody is left to have it
                if (rounds && match.stage === 'league' && match.status === 'void' && match.winner) settleRound(state, match);
            } else if (decides) settleWalkover(state, match);
            else if (rounds && match.teamA && match.teamB) settleRound(state, match);
            else Object.assign(match, { status: 'void', startedAt: undefined });
        } else if (match.status === 'void') bringBack(state, match, teamId, decides, rounds);
    }
}

/** One void match of a team that returned. */
function bringBack(state: TournamentState, match: MatchState, teamId: string, decides: boolean, rounds: boolean) {
    if (match.stage === 'knockout' || match.stage === 'consolation') return;
    if (rounds) return settleRound(state, match);
    if (decides) {
        propagate(state, match, undefined, undefined);
        Object.assign(match, { status: 'scheduled', winner: undefined });
        return settleWalkover(state, match);
    }
    const other = state.teams.find((t) => t._id === (match.teamA === teamId ? match.teamB : match.teamA));
    if (!other?.withdrawn) match.status = 'scheduled';
}

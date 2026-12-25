/**
 * Handing out courts as they become free: which matches can start, which one
 * comes next, and the guards that keep a team out of two matches at once and
 * two matches off the same court.
 */

import { RuleError, matchById, type MatchState, type TournamentState } from './model';

/** Called to a court and not finished: the team and the court are taken. */
export const isInPlay = (m: Pick<MatchState, 'status' | 'startedAt'>) => m.status === 'scheduled' && m.startedAt !== undefined;

const STAGE_ORDER = { league: 0, group: 0, knockout: 1, consolation: 2, complementary: 3 } as const;

/** Earlier rounds first, and the main bracket before those of the losers. */
export function byTurn(a: MatchState, b: MatchState): number {
    return STAGE_ORDER[a.stage] - STAGE_ORDER[b.stage] || a.round - b.round || Number(Boolean(b.thirdPlace)) - Number(Boolean(a.thirdPlace)) || a.slot - b.slot;
}

export function inPlay(matches: MatchState[]): MatchState[] {
    return matches.filter(isInPlay).sort((a, b) => (a.table ?? 999) - (b.table ?? 999) || (a.startedAt ?? 0) - (b.startedAt ?? 0));
}

/** Matches that could start this minute: both teams known and neither on a court. */
export function readyMatches(matches: MatchState[]): MatchState[] {
    const busy = new Set(matches.filter(isInPlay).flatMap((m) => [m.teamA, m.teamB]));
    return matches
        .filter((m) => m.status === 'scheduled' && m.startedAt === undefined && m.teamA && m.teamB && !busy.has(m.teamA) && !busy.has(m.teamB))
        .sort(byTurn);
}

/** Who should get ready, in order: each team once, or nobody would know which of its two matches comes first. */
export function nextUp(matches: MatchState[], count: number, skip: ReadonlySet<string> = new Set()): MatchState[] {
    const used = new Set<string | undefined>();
    const next: MatchState[] = [];
    for (const match of readyMatches(matches)) {
        if (used.has(match.teamA) || used.has(match.teamB)) continue;
        used.add(match.teamA).add(match.teamB);
        if (!skip.has(match._id)) next.push(match);
        if (next.length === count) break;
    }
    return next;
}

/** Courts nobody is on. Without a number of courts there is always one more. */
export function freeCourts(matches: MatchState[], tables: number | undefined): number[] {
    const taken = new Set(matches.filter(isInPlay).map((m) => m.table));
    const total = tables ?? taken.size + matches.length;
    return Array.from({ length: total }, (_, i) => i + 1).filter((n) => !taken.has(n));
}

export interface Call { matchId: string; table: number }

/** Which match goes to which free court now, never the same team twice. */
export function suggestCalls(matches: MatchState[], tables: number | undefined): Call[] {
    const courts = freeCourts(matches, tables);
    const used = new Set<string | undefined>();
    const calls: Call[] = [];
    for (const match of readyMatches(matches)) {
        if (calls.length >= courts.length) break;
        if (used.has(match.teamA) || used.has(match.teamB)) continue;
        used.add(match.teamA).add(match.teamB);
        calls.push({ matchId: match._id, table: courts[calls.length] });
    }
    return calls;
}

const label = (state: TournamentState, id: string | undefined) => state.teams.find((t) => t._id === id)?.name ?? 'Uma das equipas';

/** Calls a match to a court (the first free one unless told) and starts its clock. */
export function callMatch(state: TournamentState, id: string, now: number, table?: number): number {
    const match = matchById(state, id);
    if (match.status !== 'scheduled') throw new RuleError('Só se chama um jogo que ainda esteja por jogar.');
    if (match.startedAt !== undefined) throw new RuleError('Este jogo já foi chamado.');
    if (!match.teamA || !match.teamB) throw new RuleError('Ainda não se sabe quem joga este jogo.');
    const playing = state.matches.filter(isInPlay);
    const busy = [match.teamA, match.teamB].find((t) => playing.some((m) => m.teamA === t || m.teamB === t));
    if (busy) throw new RuleError(`${label(state, busy)} ainda está a jogar outro jogo. Lance primeiro esse resultado.`);
    const court = table ?? (state.rules.freeTables ? undefined : match.table) ?? freeCourts(state.matches, state.rules.tables)[0];
    if (court === undefined) throw new RuleError('Está tudo ocupado. Lance um resultado para libertar um lugar.');
    if (!Number.isInteger(court) || court < 1 || court > 200) throw new RuleError('O número vai de 1 a 200.');
    if (state.rules.tables && court > state.rules.tables) throw new RuleError(`Só há ${state.rules.tables} disponíveis. Mude o número em Regras se houver mais.`);
    if (playing.some((m) => m.table === court)) throw new RuleError(`O número ${court} está ocupado por outro jogo.`);
    Object.assign(match, { startedAt: now, table: court });
    return court;
}

/** Fills every free court with the next matches; returns how many were called. */
export function callAll(state: TournamentState, now: number): number {
    const calls = suggestCalls(state.matches, state.rules.tables);
    for (const call of calls) callMatch(state, call.matchId, now, call.table);
    return calls.length;
}

/** The match goes back to the queue (called by mistake, a team not here yet). */
export function releaseMatch(state: TournamentState, id: string) {
    const match = matchById(state, id);
    if (!isInPlay(match)) return;
    match.startedAt = undefined;
    if (state.rules.freeTables) match.table = undefined;
}

/** Milliseconds left on the clock (negative once time is up), or played so far when there is no limit. */
export function clockOf(startedAt: number, now: number, limitMinutes: number | undefined): { ms: number; over: boolean; limited: boolean } {
    const elapsed = Math.max(0, now - startedAt);
    if (!limitMinutes) return { ms: elapsed, over: false, limited: false };
    const left = limitMinutes * 60000 - elapsed;
    return { ms: Math.abs(left), over: left < 0, limited: true };
}

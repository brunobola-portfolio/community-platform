import type { FormatRules, MatchStage } from './rules';

/**
 * A tournament as plain data: the rules, the teams and the matches. Database
 * documents and the rows of the public query both fit it, so the same pure
 * code draws, records and ranks on the server, in the browser and in tests.
 */

export type MatchStatus = 'scheduled' | 'played' | 'postponed' | 'void' | 'bye';

export interface TeamState {
    _id: string;
    name: string;
    code?: string;
    club?: string;
    group?: string;
    seed?: number;
    withdrawn?: boolean;
}

export interface MatchState {
    _id: string;
    stage: MatchStage;
    round: number;
    group?: string;
    slot: number;
    table?: number;
    teamA?: string;
    teamB?: string;
    scoreA?: number;
    scoreB?: number;
    winner?: string;
    status: MatchStatus;
    thirdPlace?: boolean;
    startedAt?: number;
    /** Void because the board said it will not be played, not because a team left. */
    skipped?: boolean;
}

export interface TournamentState {
    rules: FormatRules;
    teams: TeamState[];
    matches: MatchState[];
}

/** A refusal written for the person at the table; the server passes it on as it is. */
export class RuleError extends Error {}

export const isPending = (m: { status: string }) => m.status === 'scheduled' || m.status === 'postponed';

export const stageOf = (state: Pick<TournamentState, 'matches'>, stage: MatchStage) => state.matches.filter((m) => m.stage === stage);

export const activeTeams = (state: Pick<TournamentState, 'teams'>) => state.teams.filter((t) => !t.withdrawn);

/** A copy to work on: the caller compares it with the original to know what to write. */
export function copyState(state: TournamentState): TournamentState {
    return { rules: state.rules, teams: state.teams.map((t) => ({ ...t })), matches: state.matches.map((m) => ({ ...m })) };
}

/** Marks matches that are not in the database yet. */
export const NEW_PREFIX = 'new:';

export function addMatch(state: TournamentState, match: Omit<MatchState, '_id'>): MatchState {
    const added = { ...match, _id: `${NEW_PREFIX}${match.stage}:${match.group ?? ''}:${match.round}:${match.slot}` };
    state.matches.push(added);
    return added;
}

export function matchById(state: TournamentState, id: string): MatchState {
    const match = state.matches.find((m) => m._id === id);
    if (!match) throw new RuleError('Jogo não encontrado.');
    return match;
}

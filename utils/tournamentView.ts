import { computeStandings, type StandingRow } from '../convex/lib/tournament/standings';
import { playerKey } from '../convex/lib/tournament/teamNames';
import { knockoutRoundTotal, roundName } from '../convex/lib/tournament/bracket';
import type { ScoringRules, TournamentFormat } from '../convex/lib/tournament/rules';

/**
 * What the backoffice, the public page and the printouts derive from a
 * tournament: rounds, who rests, progress, group tables and the podium. One
 * shape covers the admin query and the public one (which omits private fields).
 */

export type MatchStage = 'league' | 'group' | 'knockout' | 'consolation';
export type MatchStatus = 'scheduled' | 'played' | 'postponed' | 'void' | 'bye';

export interface ViewTeam {
    _id: string;
    code: string;
    name: string;
    players: string[];
    group?: string;
    withdrawn?: boolean;
    paid?: boolean;
    phone?: string;
    registrationId?: string;
    seed?: number;
    /** The registration this team came from was cancelled or deleted after the import. */
    registrationGone?: 'cancelled' | 'removed';
}

export interface ViewMatch {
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
}

export interface ViewTournament {
    format: TournamentFormat;
    status: 'setup' | 'running' | 'finished';
    legs: number;
    scoreLabel: string;
    gamesPerMatch?: number;
    scoring: ScoringRules;
    qualifiersPerGroup?: number;
}

export interface RoundView {
    key: string;
    label: string;
    stage: MatchStage;
    round: number;
    matches: ViewMatch[];
    /** Teams with no match in a league or group round (odd counts). */
    resting: ViewTeam[];
    done: boolean;
}

/** What one entry is called: a player in individual games, a team otherwise. */
export function entryNoun(teamSize: number): { one: string; many: string } {
    return teamSize === 1 ? { one: 'jogador', many: 'jogadores' } : { one: 'equipa', many: 'equipas' };
}

export const isPending = (m: ViewMatch) => m.status === 'scheduled' || m.status === 'postponed';
export const isCountable = (m: ViewMatch) => m.status !== 'bye' && m.status !== 'void';

export function teamIndex(teams: ViewTeam[]): Map<string, ViewTeam> {
    return new Map(teams.map((t) => [t._id, t]));
}

/** League and group rounds ("Jornada 3"), then knockout rounds by name. */
export function roundsOf(matches: ViewMatch[], teams: ViewTeam[]): RoundView[] {
    const rounds: RoundView[] = [];
    const robin = matches.filter((m) => m.stage !== 'knockout');
    const numbers = [...new Set(robin.map((m) => m.round))].sort((a, b) => a - b);
    for (const n of numbers) {
        const inRound = robin.filter((m) => m.round === n).sort((a, b) => (a.group ?? '').localeCompare(b.group ?? '') || a.slot - b.slot);
        const playing = new Set(inRound.flatMap((m) => [m.teamA, m.teamB]));
        rounds.push({
            key: `r${n}`,
            label: `${n}.ª jornada`,
            stage: inRound[0].stage,
            round: n,
            matches: inRound,
            resting: teams.filter((t) => !t.withdrawn && !playing.has(t._id) && (inRound[0].stage === 'league' || inRound.some((m) => m.group === t.group))),
            done: inRound.every((m) => !isPending(m)),
        });
    }
    const knockout = matches.filter((m) => m.stage === 'knockout');
    const total = knockoutRoundTotal(knockout);
    for (let r = 1; r <= total; r++) {
        const inRound = knockout.filter((m) => m.round === r && m.status !== 'bye').sort((a, b) => Number(Boolean(a.thirdPlace)) - Number(Boolean(b.thirdPlace)) || a.slot - b.slot);
        if (!inRound.length) continue;
        rounds.push({ key: `k${r}`, label: roundName(r, total), stage: 'knockout', round: r, matches: inRound, resting: [], done: inRound.every((m) => !isPending(m)) });
    }
    return rounds;
}

/** The round to open by default: the first one with something still to play. */
export function currentRound(rounds: RoundView[]): RoundView | undefined {
    return rounds.find((r) => !r.done) ?? rounds[rounds.length - 1];
}

export function progress(matches: ViewMatch[]): { played: number; total: number; percent: number } {
    const counted = matches.filter(isCountable);
    const played = counted.filter((m) => m.status === 'played').length;
    return { played, total: counted.length, percent: counted.length ? Math.round((played / counted.length) * 100) : 0 };
}

/** One table per group, or a single table for a league. */
export function tables(tournament: ViewTournament, teams: ViewTeam[], matches: ViewMatch[]): { group?: string; rows: StandingRow[] }[] {
    const toRow = (t: ViewTeam) => ({ id: t._id, name: t.name, withdrawn: t.withdrawn });
    if (tournament.format === 'league') {
        return [{ rows: computeStandings(teams.map(toRow), matches.filter((m) => m.stage === 'league'), tournament.scoring) }];
    }
    const groups = [...new Set(teams.map((t) => t.group).filter((g): g is string => Boolean(g)))].sort();
    return groups.map((group) => ({
        group,
        rows: computeStandings(teams.filter((t) => t.group === group).map(toRow), matches.filter((m) => m.group === group), tournament.scoring),
    }));
}

/**
 * First, second and third once they are known: the knockout final and 3rd
 * place match, or the top of a finished league.
 */
export function podium(tournament: ViewTournament, teams: ViewTeam[], matches: ViewMatch[]): (ViewTeam | undefined)[] {
    const byId = teamIndex(teams);
    const knockout = matches.filter((m) => m.stage === 'knockout');
    if (knockout.length) {
        const total = knockoutRoundTotal(knockout);
        const final = knockout.find((m) => m.round === total && !m.thirdPlace);
        const third = knockout.find((m) => m.thirdPlace);
        if (!final?.winner) return [];
        const runnerUp = final.winner === final.teamA ? final.teamB : final.teamA;
        const thirdWinner = third?.winner;
        return [byId.get(final.winner), runnerUp ? byId.get(runnerUp) : undefined, thirdWinner ? byId.get(thirdWinner) : undefined];
    }
    if (tournament.format !== 'league' || tournament.status !== 'finished') return [];
    const [table] = tables(tournament, teams, matches);
    return table.rows.filter((r) => !r.withdrawn).slice(0, 3).map((r) => byId.get(r.teamId));
}

/** "Jogo adiado", "Por jogar", "Desistência"… for a status chip. */
export const STATUS_LABEL: Record<MatchStatus, string> = {
    scheduled: 'Por jogar',
    played: 'Terminado',
    postponed: 'Adiado',
    void: 'Anulado',
    bye: 'Isento',
};

/** A void knockout match with a winner was a walkover: say so rather than "Anulado". */
export function statusLabel(match: Pick<ViewMatch, 'status' | 'winner'>): string {
    return match.status === 'void' && match.winner ? 'Desistência' : STATUS_LABEL[match.status];
}

/**
 * The fee per player the event's price means, worked out like the tournament
 * does when it is prepared: a team price is split between the players.
 */
export function eventFeePerPlayer(entryPrice: number | undefined, eventTeamSize: number | undefined, teamSize: number): number | undefined {
    if (!entryPrice) return undefined;
    return Math.round((entryPrice / ((eventTeamSize ?? 1) >= 2 ? teamSize : 1)) * 100) / 100;
}

/** "B · Os Ases", or just "Equipa B" when the name is only the letter again. */
export function teamLabel(team: Pick<ViewTeam, 'code' | 'name'>): string {
    return team.name === `Equipa ${team.code}` ? team.name : `${team.code} · ${team.name}`;
}

export type PublicPhase = 'setup' | 'drawn' | 'live' | 'finished';

/**
 * What the public sees: a draw made the day before is not "live" yet, so a
 * running tournament only goes live with its first result.
 */
export function publicPhase(status: 'setup' | 'running' | 'finished', played: number): PublicPhase {
    if (status !== 'running') return status;
    return played > 0 ? 'live' : 'drawn';
}

export function formatScore(value: number | undefined): string {
    return value === undefined ? '–' : value.toLocaleString('pt-PT');
}

export interface TeamWarnings {
    /** Teams whose registration was cancelled or deleted: they would still be drawn. */
    gone: ViewTeam[];
    /** The same player in more than one team still in the tournament. */
    shared: { name: string; codes: string[] }[];
}

export { playerKey };

/** What the board should look at before the draw; withdrawn teams are left out. */
export function teamWarnings(teams: ViewTeam[]): TeamWarnings {
    const active = teams.filter((t) => !t.withdrawn);
    const seen = new Map<string, { name: string; codes: string[] }>();
    for (const t of active) {
        for (const p of new Set(t.players.map(playerKey))) {
            if (!p) continue;
            const entry = seen.get(p) ?? { name: t.players.find((n) => playerKey(n) === p) ?? p, codes: [] };
            entry.codes.push(t.code);
            seen.set(p, entry);
        }
    }
    return {
        gone: active.filter((t) => t.registrationGone),
        shared: [...seen.values()].filter((e) => e.codes.length > 1),
    };
}

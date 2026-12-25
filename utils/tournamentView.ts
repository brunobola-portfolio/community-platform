import { BARRAGE_ROUND_LABEL } from '../convex/lib/tournament/barrage';
import { knockoutRoundTotal, roundName } from '../convex/lib/tournament/bracket';
import { undoLastDraw } from '../convex/lib/tournament/draw';
import type { MeleeMember } from '../convex/lib/tournament/melee';
import { copyState, isPending as pending, type MatchState, type MatchStatus, type TeamState, type TournamentState } from '../convex/lib/tournament/model';
import { phaseOf, type Phase } from '../convex/lib/tournament/phase';
import { SIDE_LABEL, SIDE_STAGES, isSideStage, type BracketStage, type FormatRules, type MatchStage, type SideStage } from '../convex/lib/tournament/rules';
import { finalPlacings, sidePlacings, type Placing } from '../convex/lib/tournament/placings';
import { cutoffTies as tiesOf, type CutoffTie } from '../convex/lib/tournament/qualify';
import { tournamentTables, type TournamentTable } from '../convex/lib/tournament/tables';
import { playerKey } from '../convex/lib/tournament/teamNames';

/**
 * What the backoffice, the public page and the printouts derive from a
 * tournament: rounds, who rests, progress, group tables and the podium. One
 * shape covers the admin query and the public one (which omits private fields).
 * The words around them are in tournamentText.ts.
 */

export type { MatchStage, MatchStatus };

export interface ViewTeam extends TeamState {
    code: string;
    players: string[];
    paid?: boolean;
    phone?: string;
    registrationId?: string;
    /** Partners drawn on the day ("à mêlée"), and what each one brought. */
    melee?: MeleeMember[];
    /** The registration this team came from was cancelled or deleted after the import. */
    registrationGone?: 'cancelled' | 'removed';
}

export type ViewMatch = MatchState;

export interface ViewTournament extends FormatRules {
    status: 'setup' | 'running' | 'finished';
    scoreLabel: string;
    gamesPerMatch?: number;
    preset?: string;
}

export interface RoundView {
    key: string;
    label: string;
    stage: MatchStage;
    round: number;
    matches: ViewMatch[];
    /** Teams with no match in a league or group round (odd counts). */
    resting: ViewTeam[];
    /** Teams that win the round without an opponent (13–7), or wait for the next match of their pool. */
    exempt: ViewTeam[];
    done: boolean;
}

/** What one entry is called: a player in individual games, a team otherwise. */
export function entryNoun(teamSize: number): { one: string; many: string } {
    return teamSize === 1 ? { one: 'jogador', many: 'jogadores' } : { one: 'equipa', many: 'equipas' };
}

export const isPending = (m: ViewMatch) => pending(m);
export const isCountable = (m: ViewMatch) => m.status !== 'bye' && m.status !== 'void';

export function teamIndex(teams: ViewTeam[]): Map<string, ViewTeam> {
    return new Map(teams.map((t) => [t._id, t]));
}

type RoundRules = Pick<FormatRules, 'format' | 'groupMode'>;

/** One league or group round; the exempt teams come apart from the matches to play. */
function firstStageRound(n: number, all: ViewMatch[], teams: ViewTeam[], rules?: RoundRules): RoundView {
    const inRound = all.filter((m) => m.round === n).sort((a, b) => (a.group ?? '').localeCompare(b.group ?? '') || a.slot - b.slot);
    const playing = new Set(inRound.flatMap((m) => [m.teamA, m.teamB]));
    const { stage } = inRound[0];
    const barrage = stage === 'group' && rules?.groupMode === 'barrage';
    const exempt = new Set(inRound.filter((m) => m.status === 'bye').map((m) => m.winner));
    // In a pool with a decider, whoever is not playing is already through, or out: nobody rests
    const resting = barrage ? [] : teams.filter((t) => !t.withdrawn && !playing.has(t._id) && (stage === 'league' || inRound.some((m) => m.group === t.group)));
    return {
        key: `r${n}`,
        label: barrage ? BARRAGE_ROUND_LABEL[n] : `${n}.ª jornada`,
        stage,
        round: n,
        // Nor the exempt round of a team that left: void, with nobody on the other side
        matches: inRound.filter((m) => m.status !== 'bye' && !(m.status === 'void' && !m.teamB)),
        resting,
        exempt: teams.filter((t) => exempt.has(t._id)),
        done: inRound.every((m) => !isPending(m)),
    };
}

function bracketRounds(stage: BracketStage, matches: ViewMatch[]): RoundView[] {
    const bracket = matches.filter((m) => m.stage === stage);
    const total = knockoutRoundTotal(bracket);
    const rounds: RoundView[] = [];
    for (let r = 1; r <= total; r++) {
        const inRound = bracket.filter((m) => m.round === r && m.status !== 'bye').sort((a, b) => Number(Boolean(a.thirdPlace)) - Number(Boolean(b.thirdPlace)) || a.slot - b.slot);
        if (!inRound.length) continue;
        const name = roundName(r, total);
        rounds.push({ key: `${stage}${r}`, label: isSideStage(stage) ? `${SIDE_LABEL[stage]} · ${name}` : name, stage, round: r, matches: inRound, resting: [], exempt: [], done: inRound.every((m) => !isPending(m)) });
    }
    return rounds;
}

/** League and group rounds ("Jornada 3"), then knockout rounds by name, then the brackets of the losers. */
export function roundsOf(matches: ViewMatch[], teams: ViewTeam[], rules?: RoundRules): RoundView[] {
    const first = matches.filter((m) => m.stage === 'league' || m.stage === 'group');
    const numbers = [...new Set(first.map((m) => m.round))].sort((a, b) => a - b);
    return [...numbers.map((n) => firstStageRound(n, first, teams, rules)), ...bracketRounds('knockout', matches), ...SIDE_STAGES.flatMap((side) => bracketRounds(side, matches))];
}

/** The round to open by default: the first one with something still to play. */
export function currentRound(rounds: RoundView[]): RoundView | undefined {
    return rounds.find((r) => !r.done) ?? rounds[rounds.length - 1];
}

/** `undrawn`: matches certain to come but not drawn yet, so the bar never reads 100% between two rounds. */
export function progress(matches: ViewMatch[], undrawn = 0): { played: number; total: number; percent: number } {
    const counted = matches.filter(isCountable);
    const played = counted.filter((m) => m.status === 'played').length;
    const total = counted.length + undrawn;
    return { played, total, percent: total ? Math.round((played / total) * 100) : 0 };
}

export const viewState = (tournament: FormatRules, teams: ViewTeam[], matches: ViewMatch[]): TournamentState => ({ rules: tournament, teams, matches });

/** What is left to play and to draw, for any format. */
export const phaseFor = (tournament: FormatRules, teams: ViewTeam[], matches: ViewMatch[]): Phase => phaseOf(viewState(tournament, teams, matches));

/** The round that can still be drawn again ("4.ª jornada", "Quartos de final"): drawn after the first and nobody played it. */
export function undoableDraw(tournament: FormatRules, teams: ViewTeam[], matches: ViewMatch[]): string | null {
    try {
        const label = undoLastDraw(copyState(viewState(tournament, teams, matches)));
        // The final comes by itself after the semi-finals: there is no draw to repeat
        return label === 'Final' ? null : label;
    } catch {
        return null;
    }
}

/** Teams level on every criterion across the line of who goes through: the board has to choose. */
export function cutoffTies(tournament: ViewTournament, teams: ViewTeam[], matches: ViewMatch[]): CutoffTie[] {
    return tiesOf(tournament, tables(tournament, teams, matches));
}

/** One table per group, or a single table for a league and for rounds. */
export function tables(tournament: ViewTournament, teams: ViewTeam[], matches: ViewMatch[]): TournamentTable[] {
    return tournamentTables(tournament, teams, matches);
}

/** How many rows of a table go through, when a final stage follows it. */
export function qualifiersOf(tournament: ViewTournament, group: string | undefined): number | undefined {
    if (group) return tournament.qualifiersPerGroup ?? 2;
    return tournament.format === 'rounds' && tournament.qualifiers ? tournament.qualifiers : undefined;
}

export interface PodiumPlace { team: ViewTeam; place: number }

/** Winner, runner-up and, where there is such a match, 3rd place of a bracket whose final is decided. */
function bracketTop(bracket: ViewMatch[], byId: Map<string, ViewTeam>): PodiumPlace[] {
    const total = knockoutRoundTotal(bracket);
    const final = bracket.find((m) => m.round === total && !m.thirdPlace);
    if (!final?.winner) return [];
    const ids = [final.winner, final.winner === final.teamA ? final.teamB : final.teamA, bracket.find((m) => m.thirdPlace)?.winner];
    return ids.flatMap((id, i) => {
        const team = id ? byId.get(id) : undefined;
        return team ? [{ team, place: i + 1 }] : [];
    });
}

/**
 * The first three places once they are known, best first. A finished
 * tournament shows its final places, shared ones included, the same as the
 * certificates and the ranking; before that, a bracket already decided.
 */
export function podium(tournament: ViewTournament, teams: ViewTeam[], matches: ViewMatch[]): PodiumPlace[] {
    const byId = teamIndex(teams);
    const knockout = matches.filter((m) => m.stage === 'knockout');
    if (tournament.status !== 'finished') return bracketTop(knockout, byId);
    // Closed without a single result: everyone is level, and nobody won
    if (!matches.some((m) => m.status === 'played') && !knockout.length) return [];
    return placesOf(tournament, teams, matches).filter((p) => p.place <= 3);
}

function withTeams(placings: Placing[], teams: ViewTeam[]): PodiumPlace[] {
    const byId = teamIndex(teams);
    return placings.flatMap(({ teamId, place }) => {
        const team = byId.get(teamId);
        return team ? [{ team, place }] : [];
    });
}

const placesOf = (tournament: ViewTournament, teams: ViewTeam[], matches: ViewMatch[]) => withTeams(finalPlacings(tournament, teams, matches), teams);

/** Every final place once a bracket decided the tournament; empty while it runs, or when the table itself is the last word. */
export function finalTable(tournament: ViewTournament, teams: ViewTeam[], matches: ViewMatch[]): PodiumPlace[] {
    return matches.some((m) => m.stage === 'knockout') ? placesOf(tournament, teams, matches) : [];
}

export interface SideResult { stage: SideStage; label: string; places: PodiumPlace[] }

/** The places of the consolation and the complementary, up to 4th, each once its final is decided. */
export function sideResults(teams: ViewTeam[], matches: ViewMatch[]): SideResult[] {
    return SIDE_STAGES.map((stage) => ({ stage, label: SIDE_LABEL[stage], places: withTeams(sidePlacings(stage, matches), teams) })).filter((r) => r.places.length > 0);
}

/** The brackets of the losers already drawn, in order. */
export const sideStagesOf = (matches: ViewMatch[]): SideStage[] => SIDE_STAGES.filter((side) => matches.some((m) => m.stage === side));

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
/**
 * What a team owes and what it has already paid, in euros. In an event where
 * people sign up one by one, somebody without a partner owes one share, and a
 * team whose partners were drawn counts whoever has paid; everywhere else a
 * team missing a name owes the whole price all the same.
 */
export function teamMoney(team: Pick<ViewTeam, 'players' | 'paid' | 'melee'>, rules: { feePerPlayer?: number; teamSize: number }, onePerson: boolean): { owed: number; paid: number } {
    const fee = rules.feePerPlayer ?? 0;
    const shares = team.melee || (onePerson && team.players.length === 1) ? team.players.length : Math.max(rules.teamSize, team.players.length, 1);
    const paidShares = team.paid ? shares : (team.melee ?? []).filter((m) => m.paid).length;
    return { owed: fee * shares, paid: fee * paidShares };
}

/** Who still owes in a team whose partners were drawn, when somebody there has paid. */
export function partlyPaid(team: Pick<ViewTeam, 'paid' | 'melee'>): string[] {
    const members = team.melee ?? [];
    return !team.paid && members.some((m) => m.paid) ? members.filter((m) => !m.paid).map((m) => m.player) : [];
}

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

import { knockoutRoundTotal } from './bracket';
import type { ScoringRules, TournamentFormat } from './rules';
import { computeStandings } from './standings';

export interface Placing {
    teamId: string;
    /** 1-based; teams that cannot be told apart share it. */
    place: number;
}

interface PlacingTournament {
    format: TournamentFormat;
    scoring: ScoringRules;
}

interface PlacingTeam {
    _id: string;
    name: string;
    withdrawn?: boolean;
}

interface PlacingMatch {
    stage: string;
    round: number;
    teamA?: string;
    teamB?: string;
    scoreA?: number;
    scoreB?: number;
    winner?: string;
    status: string;
    thirdPlace?: boolean;
}

const loserOf = (m: PlacingMatch) => (m.winner === m.teamA ? m.teamB : m.teamA);

/** Final places of a tournament: the knockout first, everybody else by the table. */
export function finalPlacings(tournament: PlacingTournament, teams: PlacingTeam[], matches: PlacingMatch[]): Placing[] {
    const out: Placing[] = [];
    const placed = new Set<string>();
    const put = (ids: (string | undefined)[]) => {
        const fresh = ids.filter((id): id is string => id !== undefined && !placed.has(id));
        const place = placed.size + 1;
        for (const teamId of fresh) { placed.add(teamId); out.push({ teamId, place }); }
    };
    const knockout = matches.filter((m) => m.stage === 'knockout');
    const third = knockout.find((m) => m.thirdPlace && m.winner);
    for (let round = knockoutRoundTotal(knockout); round >= 1; round--) {
        const decided = knockout.filter((m) => m.round === round && !m.thirdPlace && m.winner);
        if (!placed.size) {
            put(decided.map((m) => m.winner));
            put(decided.map(loserOf));
            if (third) { put([third.winner]); put([loserOf(third)]); }
        } else {
            put(decided.map(loserOf));
        }
    }
    const rest = teams.filter((t) => !placed.has(t._id) && !t.withdrawn).map((t) => ({ id: t._id, name: t.name }));
    const table = computeStandings(rest, matches.filter((m) => m.stage !== 'knockout'), tournament.scoring);
    const before = placed.size;
    for (const row of table) out.push({ teamId: row.teamId, place: before + row.rank });
    return out;
}

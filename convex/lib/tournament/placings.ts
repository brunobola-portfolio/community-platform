/**
 * The final places of a finished tournament, for the season ranking and the
 * certificates. The knockout decides the top: teams knocked out in the same
 * round share a place (without a 3rd place match, both semi-finalists are
 * 3rd). Below it come the teams that never reached it, by the table; from
 * groups, all the 3rds share a place, then all the 4ths. A team that withdrew
 * before the final stage has no place. The consolation bracket never changes
 * these places: it has its own winner.
 */

import { knockoutRoundTotal } from './bracket';
import type { MatchState, TeamState } from './model';
import type { FormatRules } from './rules';
import type { StandingRow } from './standings';
import { tournamentTables } from './tables';

export interface Placing { teamId: string; place: number }

export type PlacingTournament = Pick<FormatRules, 'format' | 'scoring' | 'groupMode'> & { status: string };

const loserOf = (m: MatchState) => (m.winner === m.teamA ? m.teamB : m.teamA);

/** Teams of the knockout, best first, in groups that share a place. */
function knockoutTiers(knockout: MatchState[]): string[][] {
    const total = knockoutRoundTotal(knockout);
    const main = knockout.filter((m) => !m.thirdPlace && m.winner);
    const final = main.find((m) => m.round === total);
    if (!final?.winner) return [];
    const tiers: (string | undefined)[][] = [[final.winner], [loserOf(final)]];
    const third = knockout.find((m) => m.thirdPlace && m.winner);
    if (third) tiers.push([third.winner], [loserOf(third)]);
    const placed = new Set(tiers.flat());
    for (let round = total - 1; round >= 1; round--) {
        tiers.push(main.filter((m) => m.round === round && m.teamA && m.teamB).map(loserOf).filter((id) => !placed.has(id)));
    }
    return tiers.map((tier) => tier.filter((id): id is string => Boolean(id))).filter((tier) => tier.length);
}

/** Rows level on `rank`, best first, without anyone already placed or gone. */
function tableTiers(tables: { rows: StandingRow[] }[], placed: Set<string>, byPosition: boolean): string[][] {
    const tiers = new Map<number, string[]>();
    for (const { rows } of tables) {
        const active = rows.filter((r) => !r.withdrawn);
        active.forEach((row) => {
            if (placed.has(row.teamId)) return;
            // Groups: the position in it, the same for teams nothing separates
            const tier = byPosition ? active.findIndex((r) => r.rank === row.rank && !placed.has(r.teamId)) + 1 : row.rank;
            tiers.set(tier, [...(tiers.get(tier) ?? []), row.teamId]);
        });
    }
    return [...tiers].sort(([a], [b]) => a - b).map(([, ids]) => ids);
}

/** Places of a finished tournament, shared where nothing separates the teams; empty before it ends. */
export function finalPlacings(tournament: PlacingTournament, teams: TeamState[], matches: MatchState[]): Placing[] {
    if (tournament.status !== 'finished') return [];
    const knockout = matches.filter((m) => m.stage === 'knockout');
    const tiers = knockoutTiers(knockout);
    if (tournament.format !== 'knockout') {
        const placed = new Set(tiers.flat());
        tiers.push(...tableTiers(tournamentTables(tournament, teams, matches), placed, tournament.format === 'groups'));
    }
    const out: Placing[] = [];
    for (const tier of tiers) {
        const place = out.length + 1;
        for (const teamId of tier) out.push({ teamId, place });
    }
    return out;
}

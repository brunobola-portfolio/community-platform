/**
 * Who leaves the groups or the rounds for the final stage. Teams level on
 * every criterion across the last place are not separated here: the board
 * says who goes through, and its choice is checked against the table.
 */

import { BARRAGE_QUALIFIERS } from './barrage';
import { seedFromGroups } from './bracket';
import { RuleError, type TournamentState } from './model';
import { DEFAULT_QUALIFIERS, type FormatRules } from './rules';
import type { StandingRow } from './standings';
import { tournamentTables, type TournamentTable } from './tables';

export interface CutoffTie {
    group?: string;
    /** How many of these teams still go through. */
    places: number;
    teams: { teamId: string; name: string }[];
}

type QualifyRules = Pick<FormatRules, 'format' | 'groupMode' | 'qualifiers' | 'qualifiersPerGroup'>;

/** How many teams of each table go through; 0 when no final stage follows. */
export function qualifiersPerTable(rules: QualifyRules): number {
    if (rules.format === 'rounds') return rules.qualifiers ?? DEFAULT_QUALIFIERS;
    if (rules.format !== 'groups') return 0;
    return rules.groupMode === 'barrage' ? BARRAGE_QUALIFIERS : rules.qualifiersPerGroup ?? 2;
}

const active = (rows: StandingRow[]) => rows.filter((r) => !r.withdrawn);

/** The ties only the board can settle, one per table at most. The matches of a pool with a decider leave none. */
export function cutoffTies(rules: QualifyRules, tables: TournamentTable[]): CutoffTie[] {
    const count = qualifiersPerTable(rules);
    if (!count || (rules.format === 'groups' && rules.groupMode === 'barrage')) return [];
    return tables.flatMap(({ group, rows: all }) => {
        const rows = active(all);
        const [inside, outside] = [rows[count - 1], rows[count]];
        if (!inside || !outside || inside.rank !== outside.rank) return [];
        const level = rows.filter((r) => r.rank === inside.rank);
        return [{ group, places: count - rows.indexOf(level[0]), teams: level.map(({ teamId, name }) => ({ teamId, name })) }];
    });
}

const listed = (names: string[]) => `${names.slice(0, -1).join(', ')} e ${names[names.length - 1]}`;

/** Refuses a missing, incomplete or out-of-date choice. */
function checkPicks(ties: CutoffTie[], picks: string[]) {
    const known = new Set(ties.flatMap((t) => t.teams.map((x) => x.teamId)));
    if (picks.some((id) => !known.has(id))) throw new RuleError('A classificação mudou entretanto. Confira-a e volte a escolher quem passa.');
    for (const tie of ties) {
        const chosen = new Set(picks.filter((id) => tie.teams.some((t) => t.teamId === id))).size;
        const where = `${tie.group ? `Grupo ${tie.group}: ` : ''}empate absoluto na última vaga entre ${listed(tie.teams.map((t) => t.name))}`;
        if (!picks.length) throw new RuleError(`${where.replace(/^e/, 'E')}. Escolha quem passa, ou tire à sorte, em Classificação.`);
        if (chosen !== tie.places) throw new RuleError(`${where.replace(/^e/, 'E')}. Escolha ${tie.places} ${tie.places === 1 ? 'equipa' : 'equipas'}, nem mais nem menos.`);
    }
}

/** Who goes through, best first, and who is left, best first. */
export function qualified(state: TournamentState, picks: string[] = []): { through: string[]; rest: string[] } {
    const tables = tournamentTables(state.rules, state.teams, state.matches);
    const ties = cutoffTies(state.rules, tables);
    checkPicks(ties, picks);
    const count = qualifiersPerTable(state.rules);
    const ids = tables.map(({ group, rows }) => {
        const order = active(rows).map((r) => r.teamId);
        const tie = ties.find((t) => t.group === group);
        if (!tie) return order;
        // Only the places of the level teams change hands: the ones chosen first
        const level = tie.teams.map((t) => t.teamId).sort((a, b) => Number(picks.includes(b)) - Number(picks.includes(a)));
        return order.map((id) => (level.includes(id) ? level[order.indexOf(id) - order.indexOf(tie.teams[0].teamId)] : id));
    });
    if (state.rules.format === 'rounds') return { through: ids[0].slice(0, count), rest: ids[0].slice(count) };
    const left = ids.map((group) => group.slice(count));
    return { through: seedFromGroups(ids, count), rest: seedFromGroups(left, Math.max(0, ...left.map((g) => g.length))) };
}

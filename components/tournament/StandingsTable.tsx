import React from 'react';
import { cn } from '../../utils/cn';
import type { StandingRow } from '../../convex/lib/tournament/standings';
import type { RankBy } from '../../convex/lib/tournament/rules';
import type { ViewTeam } from '../../utils/tournamentView';
import { teamSubtitle, type ExtraColumn } from '../../utils/tournamentText';

interface StandingsTableProps {
    rows: StandingRow[];
    teams: Map<string, ViewTeam>;
    rankBy: RankBy;
    scoreLabel: string;
    /** The table counts wins and nothing else (petanca): V is the bold column and Pts goes away. */
    winsOnly?: boolean;
    /** Tie-break values this tournament uses beyond the difference (Buchholz…). */
    extra?: ExtraColumn[];
    /** Group stage: the first N rows go through and are marked. */
    qualifiers?: number;
    /** Big type for the screen at the venue. */
    large?: boolean;
    caption?: string;
}

const MEDAL = ['bg-amber-400 text-amber-950', 'bg-slate-300 text-slate-900', 'bg-orange-400 text-orange-950'];

const num = (value: number) => value.toLocaleString('pt-PT');
const signed = (value: number) => (value > 0 ? `+${num(value)}` : num(value));

/**
 * The table everyone looks at. With Sueca ranked by points scored, the bold
 * column is the points total; with league points it is "Pts". Columns that
 * matter less hide on a phone instead of forcing a sideways scroll.
 */
export const StandingsTable: React.FC<StandingsTableProps> = ({ rows, teams, rankBy, scoreLabel, winsOnly = false, extra = [], qualifiers, large = false, caption }) => {
    const cell = large ? 'px-3 py-3 text-lg md:text-2xl' : 'px-1.5 py-2.5 text-sm sm:px-2';
    const head = cn('font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400', large ? 'px-3 py-2 text-sm md:text-base' : 'px-2 py-2 text-[11px]');
    const scored = rankBy === 'scored';
    const strong = 'font-bold text-slate-900 dark:text-white';
    const soft = 'text-slate-700 dark:text-slate-300';
    // Without draws and points to show there is room on a phone for the difference that decides
    const diffShown = winsOnly ? '' : 'hidden sm:table-cell';
    const drawsShown = winsOnly ? 'hidden' : 'hidden sm:table-cell';
    // Before the first result everyone is level: eleven gold "1"s would read as a podium
    const started = rows.some(r => r.played > 0);
    return (
        <div className="custom-scrollbar overflow-x-auto rounded-2xl border border-slate-200 bg-white dark:border-white/10 dark:bg-white/[0.03]">
            <table className="w-full border-collapse tabular-nums">
                {caption && <caption className="px-4 pt-3 text-left text-sm font-semibold text-slate-700 dark:text-slate-200">{caption}</caption>}
                <thead>
                    <tr className="border-b border-slate-200 dark:border-white/10">
                        <th scope="col" className={cn(head, 'w-10 text-center sm:w-12')}>#</th>
                        <th scope="col" className={cn(head, 'text-left')}>Equipa</th>
                        <th scope="col" className={cn(head, 'text-center')} title="Jogos">J</th>
                        <th scope="col" className={cn(head, 'text-center', scored && 'hidden sm:table-cell')} title="Vitórias">V</th>
                        <th scope="col" className={cn(head, 'text-center', drawsShown)} title="Empates">E</th>
                        <th scope="col" className={cn(head, 'hidden text-center sm:table-cell')} title="Derrotas">D</th>
                        <th scope="col" className={cn(head, 'text-right', scored ? '' : 'hidden md:table-cell')}>{scored ? scoreLabel : 'Marc.'}</th>
                        <th scope="col" className={cn(head, 'hidden text-right md:table-cell')} title="Sofridos">Sofr.</th>
                        <th scope="col" className={cn(head, 'text-right', diffShown)} title="Diferença">Dif.</th>
                        {extra.map(c => <th key={c.key} scope="col" className={cn(head, 'hidden text-right sm:table-cell')} title={c.title}>{c.short}</th>)}
                        {!scored && !winsOnly && <th scope="col" className={cn(head, 'text-right')} title="Pontos">Pts</th>}
                    </tr>
                </thead>
                <tbody>
                    {rows.map((row, i) => {
                        const team = teams.get(row.teamId);
                        const through = qualifiers !== undefined && i < qualifiers && !row.withdrawn;
                        return (
                            <tr key={row.teamId} className={cn('border-b border-slate-100 last:border-0 dark:border-white/5', through && 'bg-emerald-500/[0.07]', row.withdrawn && 'opacity-50')}>
                                <td className={cn(cell, 'text-center')}>
                                    <span className={cn('inline-flex min-w-7 items-center justify-center rounded-full px-1.5 font-bold', large ? 'h-10 min-w-10' : 'h-7', started && row.played > 0 && row.rank <= 3 && !row.withdrawn && qualifiers === undefined ? MEDAL[row.rank - 1] : 'text-slate-600 dark:text-slate-300')}>
                                        {started ? row.rank : '–'}
                                    </span>
                                </td>
                                <th scope="row" className={cn(cell, 'text-left font-normal')}>
                                    <div className="flex items-center gap-2">
                                        {team && <span className={cn('shrink-0 rounded-md bg-brand-600/15 font-mono font-bold text-brand-700 dark:text-brand-300', large ? 'px-2 py-0.5 text-base md:text-xl' : 'px-1.5 text-xs')}>{team.code}</span>}
                                        <div className={cn('min-w-0', !large && 'max-w-[10rem] sm:max-w-none')}>
                                            <div className="truncate font-semibold text-slate-900 dark:text-white">{row.name}{row.withdrawn && <span className="ml-2 text-xs font-normal text-slate-500">(desistiu)</span>}{row.byes > 0 && <span className="ml-2 text-xs font-normal text-slate-500 dark:text-slate-400" title="Jornadas ganhas sem jogar">{row.byes === 1 ? 'isento 1 vez' : `isento ${row.byes} vezes`}</span>}</div>
                                            {team && teamSubtitle(team) && <div className={cn('truncate text-slate-500 dark:text-slate-400', large ? 'text-sm md:text-base' : 'text-xs')}>{teamSubtitle(team)}</div>}
                                        </div>
                                    </div>
                                </th>
                                <td className={cn(cell, 'text-center text-slate-700 dark:text-slate-300')}>{row.played}</td>
                                <td className={cn(cell, 'text-center', winsOnly ? strong : soft, scored && 'hidden sm:table-cell')}>{row.won}</td>
                                <td className={cn(cell, 'text-center', soft, drawsShown)}>{row.drawn}</td>
                                <td className={cn(cell, 'hidden text-center text-slate-700 sm:table-cell dark:text-slate-300')}>{row.lost}</td>
                                <td className={cn(cell, 'text-right', scored ? 'font-bold text-slate-900 dark:text-white' : 'hidden text-slate-700 md:table-cell dark:text-slate-300')}>{num(row.scored)}</td>
                                <td className={cn(cell, 'hidden text-right text-slate-500 md:table-cell dark:text-slate-400')}>{num(row.conceded)}</td>
                                <td className={cn(cell, 'text-right', diffShown, row.diff > 0 ? 'text-emerald-700 dark:text-emerald-400' : row.diff < 0 ? 'text-red-700 dark:text-red-400' : 'text-slate-500')}>{signed(row.diff)}</td>
                                {extra.map(c => <td key={c.key} className={cn(cell, 'hidden text-right sm:table-cell', soft)}>{c.value(row)}</td>)}
                                {!scored && !winsOnly && <td className={cn(cell, 'text-right font-bold text-slate-900 dark:text-white')}>{row.points}</td>}
                            </tr>
                        );
                    })}
                </tbody>
            </table>
        </div>
    );
};

import React, { useState } from 'react';
import type { RankingRow } from '../../convex/lib/clubs/ranking';
import { cn } from '../../utils/cn';

interface RankingTableProps {
    season: number;
    rows: RankingRow[];
}

const FIRST_ROWS = 10;
const PLACE_TONE: Record<number, string> = {
    1: 'bg-amber-400 text-amber-950',
    2: 'bg-slate-300 text-slate-900',
    3: 'bg-orange-300 text-orange-950',
};
const CELL = 'px-3 py-3 text-right tabular-nums';

/** The season table, shared by the club's page and the backoffice preview. */
export const RankingTable: React.FC<RankingTableProps> = ({ season, rows }) => {
    const [showAll, setShowAll] = useState(false);
    const shown = showAll ? rows : rows.slice(0, FIRST_ROWS);
    return (
        <div>
            <table className="w-full text-left text-slate-700 dark:text-slate-300">
                <caption className="sr-only">Ranking de {season}</caption>
                <thead>
                    <tr className="border-b border-slate-900/10 text-sm text-slate-600 dark:border-white/10 dark:text-slate-400">
                        <th scope="col" className="w-14 py-3 pl-4 font-medium"><span className="sr-only">Lugar</span></th>
                        <th scope="col" className="px-2 py-3 font-medium">Nome</th>
                        <th scope="col" className={cn(CELL, 'hidden font-medium sm:table-cell')}>Torneios</th>
                        <th scope="col" className={cn(CELL, 'font-medium')}>Vitórias</th>
                        <th scope="col" className={cn(CELL, 'pr-5 font-medium')}>Pontos</th>
                    </tr>
                </thead>
                <tbody>
                    {shown.map(row => (
                        <tr key={row.name} className="border-b border-slate-900/5 last:border-0 dark:border-white/5">
                            <td className="py-2.5 pl-4">
                                <span className={cn('inline-flex h-8 w-8 items-center justify-center rounded-full text-sm font-bold tabular-nums', PLACE_TONE[row.rank] ?? 'text-slate-600 dark:text-slate-400')}>{row.rank}</span>
                            </td>
                            <th scope="row" className="px-2 py-2.5 font-semibold text-slate-900 dark:text-white">{row.name}</th>
                            <td className={cn(CELL, 'hidden sm:table-cell')}>{row.played}</td>
                            <td className={CELL}>{row.titles}</td>
                            <td className={cn(CELL, 'pr-5 text-lg font-bold text-slate-900 dark:text-white')}>{row.points}</td>
                        </tr>
                    ))}
                </tbody>
            </table>
            {rows.length > FIRST_ROWS && (
                <button type="button" onClick={() => setShowAll(v => !v)} aria-expanded={showAll} className="min-h-12 w-full border-t border-slate-900/10 text-sm font-semibold text-brand-700 hover:bg-slate-900/3 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-500 dark:border-white/10 dark:text-brand-300 dark:hover:bg-white/3">
                    {showAll ? `Mostrar só os primeiros ${FIRST_ROWS}` : `Ver os ${rows.length} nomes`}
                </button>
            )}
        </div>
    );
};

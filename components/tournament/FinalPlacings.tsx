import React from 'react';
import { cn } from '../../utils/cn';
import type { PodiumPlace } from '../../utils/tournamentView';
import { teamSubtitle } from '../../utils/tournamentText';
import { MEDAL } from './medals';

interface FinalPlacingsProps {
    places: PodiumPlace[];
    /** Big type for the screen at the venue. */
    large?: boolean;
    caption?: string;
}

/** The final places when a bracket decided them; teams knocked out in the same round share theirs. */
export const FinalPlacings: React.FC<FinalPlacingsProps> = ({ places, large = false, caption }) => {
    const cell = large ? 'px-2 py-2.5 text-base md:px-3 md:py-3 md:text-2xl' : 'px-2 py-2.5 text-sm';
    return (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-white/10 dark:bg-white/[0.03]">
            <table className="w-full border-collapse tabular-nums">
                {caption && <caption className="px-4 pb-1 pt-3 text-left text-sm font-semibold text-slate-700 dark:text-slate-200">{caption}</caption>}
                <thead className="sr-only"><tr><th scope="col">Lugar</th><th scope="col">Equipa</th></tr></thead>
                <tbody>
                    {places.map(({ team, place }) => (
                        <tr key={team._id} className="border-b border-slate-100 last:border-0 dark:border-white/5">
                            <td className={cn(cell, 'w-14 text-center', large && 'md:w-24')}>
                                <span className={cn('inline-flex items-center justify-center rounded-full px-1.5 font-bold', large ? 'h-10 min-w-10' : 'h-7 min-w-7', MEDAL[place - 1] ?? 'text-slate-600 dark:text-slate-300')}>{place}.º</span>
                            </td>
                            <th scope="row" className={cn(cell, 'text-left font-normal')}>
                                <div className="flex items-center gap-2">
                                    <span className={cn('shrink-0 rounded-md bg-brand-600/15 font-mono font-bold text-brand-700 dark:text-brand-300', large ? 'px-2 py-0.5 text-base md:text-xl' : 'px-1.5 text-xs')}>{team.code}</span>
                                    <div className="min-w-0">
                                        <div className="break-words font-semibold text-slate-900 dark:text-white">{team.name}</div>
                                        {teamSubtitle(team) && <div className={cn('text-slate-600 dark:text-slate-400', large ? 'text-sm md:text-base' : 'text-xs')}>{teamSubtitle(team)}</div>}
                                    </div>
                                </div>
                            </th>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
};

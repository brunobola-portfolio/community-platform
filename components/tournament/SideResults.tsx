import React from 'react';
import { Trophy } from 'lucide-react';
import { cn } from '../../utils/cn';
import { teamSubtitle } from '../../utils/tournamentText';
import { teamLabel, type SideResult } from '../../utils/tournamentView';

interface SideResultsProps {
    results: SideResult[];
    /** Big type for the screen at the venue. */
    large?: boolean;
    className?: string;
}

/** Who won the consolation and the complementary, up to 4th: read out at prize-giving like the main places. */
export const SideResults: React.FC<SideResultsProps> = ({ results, large = false, className }) => {
    if (!results.length) return null;
    return (
        <div className={cn('grid gap-3', results.length > 1 && 'md:grid-cols-2', large && 'lg:gap-6', className)}>
            {results.map(({ stage, label, places }) => (
                <section key={stage} aria-label={label} className={cn('rounded-2xl border border-slate-200 bg-white dark:border-white/10 dark:bg-white/[0.03]', large ? 'p-4 lg:p-6' : 'p-4')}>
                    <h3 className={cn('flex items-center gap-2 font-bold uppercase tracking-widest text-brand-700 dark:text-brand-300', large ? 'text-base lg:text-2xl' : 'text-xs')}>
                        <Trophy size={large ? 26 : 15} aria-hidden="true" /> {label}
                    </h3>
                    <ol className={cn('mt-2', large && 'lg:mt-4 lg:space-y-2')}>
                        {places.map(({ team, place }) => (
                            <li key={team._id} className={cn('flex items-baseline gap-3 py-1', large ? 'text-lg lg:text-3xl' : 'text-sm')}>
                                <span className={cn('shrink-0 text-right font-bold tabular-nums text-slate-500 dark:text-slate-400', large ? 'w-8 lg:w-14' : 'w-6')}>{place}.º</span>
                                <span className="min-w-0">
                                    <span className={cn('break-words text-slate-900 dark:text-white', place === 1 && 'font-bold')}>{teamLabel(team)}</span>
                                    {teamSubtitle(team) && <span className={cn('block text-slate-600 dark:text-slate-400', large ? 'text-sm lg:text-lg' : 'text-xs')}>{teamSubtitle(team)}</span>}
                                </span>
                            </li>
                        ))}
                    </ol>
                </section>
            ))}
        </div>
    );
};

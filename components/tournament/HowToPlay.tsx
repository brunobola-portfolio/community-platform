import React from 'react';
import { ChevronDown, Info } from 'lucide-react';
import type { ViewTournament } from '../../utils/tournamentView';
import { howToPlay } from '../../utils/tournamentHowTo';

interface HowToPlayProps {
    tournament: ViewTournament & { teamSize?: number };
    /** Before the draw there is nothing else to read. */
    open?: boolean;
}

/** "Como se joga", folded: the rules of this tournament in plain words, for players and visitors. */
export const HowToPlay: React.FC<HowToPlayProps> = ({ tournament, open = false }) => (
    <details open={open} className="group rounded-2xl border border-slate-200 bg-white dark:border-white/10 dark:bg-white/[0.03]">
        <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 rounded-2xl px-4 py-3 text-sm font-semibold text-slate-900 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand-500 dark:text-white [&::-webkit-details-marker]:hidden">
            <Info size={16} className="text-brand-600 dark:text-brand-400" aria-hidden="true" /> Como se joga este torneio
            <ChevronDown size={16} aria-hidden="true" className="ml-auto transition group-open:rotate-180" />
        </summary>
        <dl className="grid gap-x-8 gap-y-4 px-4 pb-5 pt-1 sm:grid-cols-2">
            {howToPlay(tournament).map(({ title, text }) => (
                <div key={title}>
                    <dt className="text-sm font-semibold text-slate-900 dark:text-white">{title}</dt>
                    <dd className="mt-0.5 text-sm leading-relaxed text-slate-600 dark:text-slate-400">{text}</dd>
                </div>
            ))}
        </dl>
    </details>
);

/** The same on the venue screen, big enough to read from the back while people arrive. */
export const HowToPlaySlide: React.FC<Pick<HowToPlayProps, 'tournament'>> = ({ tournament }) => (
    <dl className="grid gap-4 lg:grid-cols-2 lg:gap-6">
        {howToPlay(tournament).map(({ title, text }) => (
            <div key={title} className="rounded-2xl border border-white/10 bg-white/[0.04] p-4 lg:p-5 [@media(max-height:800px)]:lg:p-3">
                <dt className="text-lg font-bold text-brand-300 lg:text-2xl">{title}</dt>
                <dd className="mt-1 text-base leading-snug text-slate-100 lg:text-xl">{text}</dd>
            </div>
        ))}
    </dl>
);

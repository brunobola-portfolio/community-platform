import React from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, Medal } from 'lucide-react';
import { cn } from '../../utils/cn';
import { eventPath, formatEventDate, tournamentPath } from '../../utils/share';
import { isRegistrationOpen, placesLeft } from '../../utils/registrationState';
import type { ClubEvent } from '../../utils/clubView';
import { CARD, SECTION_TITLE } from './linkStyles';

const ROW = 'group flex min-h-16 items-center gap-4 px-5 py-4 transition hover:bg-slate-900/3 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-500 dark:hover:bg-white/3';

const DateBlock: React.FC<{ iso: string }> = ({ iso }) => {
    const date = new Date(iso);
    return (
        <span aria-hidden="true" className="flex w-12 shrink-0 flex-col items-center rounded-xl bg-brand-500/10 py-1.5 text-brand-700 dark:text-brand-300">
            <span className="text-lg font-bold leading-none tabular-nums">{date.getDate()}</span>
            <span className="mt-1 text-xs uppercase">{date.toLocaleDateString('pt-PT', { month: 'short' }).replace('.', '')}</span>
        </span>
    );
};

/** What else is coming, one line each. */
export const ClubUpcoming: React.FC<{ events: ClubEvent[] }> = ({ events }) => (
    <section>
        <h2 className={SECTION_TITLE}>Também na agenda</h2>
        <ul className={cn(CARD, 'mt-4 divide-y divide-slate-900/10 overflow-hidden dark:divide-white/10')}>
            {events.map(e => (
                <li key={e._id}>
                    <Link to={eventPath(e.slug)} className={ROW}>
                        <DateBlock iso={e.date} />
                        <span className="min-w-0 flex-1">
                            <span className="block font-semibold text-slate-900 dark:text-white">{e.title}</span>
                            <span className="block text-sm text-slate-600 dark:text-slate-400">{formatEventDate(e.date)}</span>
                            {isRegistrationOpen(e) && placesLeft(e) !== 0 && <span className="mt-0.5 block text-sm font-medium text-brand-700 dark:text-brand-300">Inscrições abertas</span>}
                        </span>
                        <ChevronRight size={18} aria-hidden="true" className="shrink-0 text-slate-400" />
                    </Link>
                </li>
            ))}
        </ul>
    </section>
);

const MEDALS = ['text-amber-500', 'text-slate-400', 'text-orange-500'];

const Podium: React.FC<{ event: ClubEvent }> = ({ event }) => (
    <ol className="mt-3 space-y-2">
        {event.tournament?.podium.map((entry, i) => (
            <li key={i} className="flex items-start gap-2.5">
                <Medal size={18} aria-hidden="true" className={cn('mt-0.5 shrink-0', MEDALS[entry.place - 1])} />
                <span className="min-w-0 text-slate-700 dark:text-slate-300">
                    <span className="sr-only">{entry.place}.º lugar: </span>
                    <span className={cn('font-semibold', entry.place === 1 && 'text-slate-900 dark:text-white')}>{entry.name}</span>
                    {entry.players.length > 0 && <span className="block text-sm text-slate-600 dark:text-slate-400">{entry.players.join(' · ')}</span>}
                </span>
            </li>
        ))}
    </ol>
);

/** Latest first: podium where a tournament finished, a plain line for everything else. */
export const ClubPast: React.FC<{ events: ClubEvent[] }> = ({ events }) => (
    <section>
        <h2 className={SECTION_TITLE}>{events.some(e => e.tournament?.podium.length) ? 'Resultados recentes' : 'O que já aconteceu'}</h2>
        <ul className={cn(CARD, 'mt-4 divide-y divide-slate-900/10 overflow-hidden dark:divide-white/10')}>
            {events.map(e => (
                <li key={e._id}>
                    <Link to={e.tournament ? tournamentPath(e.slug) : eventPath(e.slug)} className={cn(ROW, 'items-start')}>
                        <DateBlock iso={e.date} />
                        <span className="min-w-0 flex-1">
                            <span className="block font-semibold text-slate-900 dark:text-white">{e.title}</span>
                            <span className="block text-sm text-slate-600 dark:text-slate-400">{new Date(e.date).toLocaleDateString('pt-PT', { day: 'numeric', month: 'long', year: 'numeric' })}</span>
                            {Boolean(e.tournament?.podium.length) && <Podium event={e} />}
                            {e.tournament && <span className="mt-3 block text-sm font-semibold text-brand-700 group-hover:underline dark:text-brand-300">Ver jogos e classificação</span>}
                        </span>
                        <ChevronRight size={18} aria-hidden="true" className="mt-1 shrink-0 text-slate-400" />
                    </Link>
                </li>
            ))}
        </ul>
    </section>
);

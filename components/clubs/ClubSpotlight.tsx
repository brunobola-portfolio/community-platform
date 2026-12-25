import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CalendarDays, MapPin } from 'lucide-react';
import { cn } from '../../utils/cn';
import { eventPath, formatEventDate, tournamentPath } from '../../utils/share';
import { formatDeadline, isRegistrationOpen, placesLeft, placesLeftText } from '../../utils/registrationState';
import type { ClubEvent } from '../../utils/clubView';
import { CARD, OUTLINE_LINK, PRIMARY_LINK } from './linkStyles';

const WhenWhere: React.FC<{ event: ClubEvent }> = ({ event }) => (
    <p className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-slate-600 dark:text-slate-400">
        <span className="inline-flex items-center gap-1.5"><CalendarDays size={16} aria-hidden="true" /> {formatEventDate(event.date)}</span>
        <span className="inline-flex items-center gap-1.5"><MapPin size={16} aria-hidden="true" /> {event.location}</span>
    </p>
);

/** A tournament on today: the results are what everyone opens the page for. */
export const LiveTournament: React.FC<{ event: ClubEvent }> = ({ event }) => (
    <section aria-label="Torneio de hoje" className={cn(CARD, 'flex flex-col gap-5 border-red-500/40 p-6 md:flex-row md:items-center md:justify-between md:p-8 dark:border-red-400/40')}>
        <div className="min-w-0">
            <p className="inline-flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-red-700 dark:text-red-300">
                <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full bg-red-500 motion-safe:animate-pulse" />
                {event.tournament?.started ? 'A decorrer agora' : 'É hoje'}
            </p>
            <h2 className="mt-2 font-serif text-2xl font-semibold text-slate-900 md:text-3xl dark:text-white">{event.title}</h2>
            <WhenWhere event={event} />
        </div>
        <Link to={tournamentPath(event.slug)} className={cn(PRIMARY_LINK, 'min-h-13 text-base')}>Ver ao vivo <ArrowRight size={18} aria-hidden="true" /></Link>
    </section>
);

const registrationNote = (event: ClubEvent): string => {
    const price = event.entryPrice ? `${event.entryPrice.toLocaleString('pt-PT')} € por ${(event.teamSize ?? 1) >= 2 ? 'equipa' : 'pessoa'}` : null;
    const deadline = event.registrationDeadline ? `Inscrições até ${formatDeadline(event.registrationDeadline)}` : null;
    return [placesLeftText(event), price, deadline].filter(Boolean).join(' · ');
};

/** What comes next, with the registration one press away. */
export const NextEvent: React.FC<{ event: ClubEvent }> = ({ event }) => {
    const open = isRegistrationOpen(event);
    const canJoin = open && placesLeft(event) !== 0;
    const note = open ? registrationNote(event) : '';
    return (
        <section aria-label={event.isTournament ? 'Próximo torneio' : 'Próximo evento'} className={cn(CARD, 'overflow-hidden md:flex')}>
            {event.imageUrl && <img src={event.imageUrl} alt="" loading="lazy" className="aspect-video w-full object-cover md:aspect-auto md:w-72 md:shrink-0" />}
            <div className="flex flex-1 flex-col gap-5 p-6 md:p-8">
                <div>
                    <p className="text-sm font-bold uppercase tracking-wider text-brand-700 dark:text-brand-400">{event.isTournament ? 'Próximo torneio' : 'Próximo evento'}</p>
                    <h2 className="mt-2 font-serif text-2xl font-semibold text-slate-900 md:text-3xl dark:text-white">{event.title}</h2>
                    <WhenWhere event={event} />
                    {note && <p className="mt-3 text-sm font-medium text-slate-700 dark:text-slate-300">{note}</p>}
                </div>
                <div className="flex flex-col gap-3 sm:flex-row">
                    <Link to={eventPath(event.slug)} className={canJoin ? PRIMARY_LINK : OUTLINE_LINK}>
                        {canJoin ? 'Inscrever' : open ? 'Esgotado: ver detalhes' : 'Ver detalhes'}
                    </Link>
                    {event.tournament && <Link to={tournamentPath(event.slug)} className={OUTLINE_LINK}>Ver o sorteio</Link>}
                </div>
            </div>
        </section>
    );
};

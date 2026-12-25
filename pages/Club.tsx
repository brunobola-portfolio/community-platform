import React from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery } from 'convex/react';
import { ChevronDown, EyeOff } from 'lucide-react';
import { api } from '../convex/_generated/api';
import { useData } from '../context/DataContext';
import { PageMeta } from '../components/PageMeta';
import { ClubContacts } from '../components/clubs/ClubContacts';
import { ClubPast, ClubUpcoming } from '../components/clubs/ClubEventLists';
import { ClubHero } from '../components/clubs/ClubHero';
import { ClubRanking } from '../components/clubs/ClubRanking';
import { LiveTournament, NextEvent } from '../components/clubs/ClubSpotlight';
import { CARD, OUTLINE_LINK } from '../components/clubs/linkStyles';
import { Skeleton } from '../components/ui/Skeleton';
import { cn } from '../utils/cn';
import { clubAgenda } from '../utils/clubView';
import { clubPath } from '../utils/share';
import { sanitizeHtml, sanitizeText } from '../utils/security';

const PROSE = 'prose max-w-none dark:prose-invert';

const ClubNotFound: React.FC = () => (
    <div className="mx-auto max-w-xl px-4 py-40 text-center">
        <PageMeta title="Clube não encontrado" />
        <h1 className="font-serif text-3xl font-semibold text-slate-900 dark:text-white">Clube não encontrado</h1>
        <p className="mt-3 text-slate-600 dark:text-slate-400">A página pode ter mudado de endereço ou deixado de estar publicada.</p>
        <Link to="/clubes" className={cn(OUTLINE_LINK, 'mt-8')}>Ver todos os clubes</Link>
    </div>
);

const ClubLoading: React.FC = () => (
    <div role="status" aria-label="A carregar o clube">
        <Skeleton className="h-96 rounded-none" />
        <div className="mx-auto max-w-6xl space-y-6 px-4 py-10"><Skeleton className="h-48" /><Skeleton className="h-64" /></div>
    </div>
);

/** A club's own page: what is on now or next, who it is, results, ranking, rules and contacts. */
export const ClubPage: React.FC = () => {
    const { slug = '' } = useParams<{ slug: string }>();
    const { settings } = useData();
    const data = useQuery(api.clubs.bySlug, { slug });
    if (data === undefined) return <ClubLoading />;
    if (data === null) return <ClubNotFound />;

    const { club, events } = data;
    const agenda = clubAgenda(events);
    const description = club.tagline || (club.description ? sanitizeText(club.description).slice(0, 160) : `${club.name}, ${settings.siteName}.`);

    return (
        <div className="min-h-screen bg-slate-50 pb-24 dark:bg-dark-bg">
            <PageMeta title={club.name} description={description} path={clubPath(club.slug)} image={club.imageUrl} />
            <ClubHero club={club} />
            <div className="relative mx-auto -mt-10 max-w-6xl space-y-6 px-4 sm:px-6 md:-mt-14 lg:px-8">
                {!club.published && (
                    <p role="status" className="flex items-start gap-2 rounded-2xl border border-amber-500/40 bg-amber-50 px-5 py-4 text-amber-900 shadow-lg dark:bg-amber-950 dark:text-amber-100">
                        <EyeOff size={18} aria-hidden="true" className="mt-0.5 shrink-0" /> <span><b>Rascunho.</b> Só quem gere o clube vê esta página. Publique-a em Administração, Clubes.</span>
                    </p>
                )}
                {agenda.live.map(event => <LiveTournament key={event._id} event={event} />)}
                {agenda.next && <NextEvent event={agenda.next} />}
                <div className="grid gap-10 pt-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
                    <div className="min-w-0 space-y-12">
                        {club.description && <section aria-label="Apresentação" className={PROSE} dangerouslySetInnerHTML={{ __html: sanitizeHtml(club.description) }} />}
                        {agenda.upcoming.length > 0 && <ClubUpcoming events={agenda.upcoming} />}
                        {club.showRanking && <ClubRanking key={club.slug} slug={club.slug} />}
                        {agenda.past.length > 0 && <ClubPast events={agenda.past} />}
                        {club.rules && (
                            <details className={cn(CARD, 'group')}>
                                <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-4 rounded-3xl px-6 py-4 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand-500 [&::-webkit-details-marker]:hidden">
                                    <h2 className="font-serif text-2xl font-semibold text-slate-900 dark:text-white">Regulamento</h2>
                                    <ChevronDown size={20} aria-hidden="true" className="shrink-0 text-slate-500 transition-transform group-open:rotate-180 dark:text-slate-400" />
                                </summary>
                                <div className={cn(PROSE, 'px-6 pb-6')} dangerouslySetInnerHTML={{ __html: sanitizeHtml(club.rules) }} />
                            </details>
                        )}
                    </div>
                    <div><ClubContacts club={club} /></div>
                </div>
            </div>
        </div>
    );
};

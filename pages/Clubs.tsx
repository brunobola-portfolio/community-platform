import React from 'react';
import { useQuery } from 'convex/react';
import { Shield } from 'lucide-react';
import { api } from '../convex/_generated/api';
import { useData } from '../context/DataContext';
import { PageMeta } from '../components/PageMeta';
import { ClubCard } from '../components/clubs/ClubCard';
import { EmptyState } from '../components/ui/EmptyState';
import { EventCardSkeleton } from '../components/ui/Skeleton';

/** Every published club of the association, in the order the board chose. */
export const ClubsPage: React.FC = () => {
    const { settings } = useData();
    const clubs = useQuery(api.clubs.list);
    return (
        <div className="min-h-screen bg-slate-50 pb-24 pt-28 md:pt-36 dark:bg-dark-bg">
            <PageMeta title="Clubes" description={`Os clubes e secções de ${settings.siteName}: horários, torneios, resultados e contactos.`} />
            <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
                <header className="max-w-3xl">
                    <h1 className="font-serif text-5xl text-slate-900 md:text-6xl dark:text-white">Clubes</h1>
                    <p className="mt-4 text-lg text-slate-600 md:text-xl dark:text-slate-400">Cada modalidade tem a sua casa. Veja quando se juntam, o que vem aí e com quem falar para começar.</p>
                </header>
                <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3" aria-busy={clubs === undefined}>
                    {clubs === undefined && [0, 1, 2].map(i => <EventCardSkeleton key={i} />)}
                    {clubs?.map(club => <ClubCard key={club._id} club={club} />)}
                </div>
                {clubs?.length === 0 && <EmptyState icon={Shield} title="Ainda não há clubes" description="Quando a associação publicar as suas secções, aparecem aqui." />}
            </div>
        </div>
    );
};

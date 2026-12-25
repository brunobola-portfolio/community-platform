import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Clock, MapPin } from 'lucide-react';
import type { ClubPageData } from '../../utils/clubView';

interface ClubHeroProps {
    club: ClubPageData['club'];
}

/** Name, sentence and the two answers people come for: when and where. Dark in both themes, over the photo. */
export const ClubHero: React.FC<ClubHeroProps> = ({ club }) => (
    <header className="relative isolate overflow-hidden bg-linear-to-br from-brand-800 to-brand-950 text-white">
        {club.imageUrl && (
            <>
                <img src={club.imageUrl} alt="" fetchPriority="high" className="absolute inset-0 -z-10 h-full w-full object-cover" />
                <div aria-hidden="true" className="absolute inset-0 -z-10 bg-linear-to-t from-slate-950/95 via-slate-950/70 to-slate-950/50" />
            </>
        )}
        <div className="mx-auto max-w-6xl px-4 pb-20 pt-28 sm:px-6 md:pb-28 md:pt-40 lg:px-8">
            <Link to="/clubes" className="inline-flex min-h-11 items-center gap-1.5 rounded-lg text-sm font-medium text-white/85 hover:text-white focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-white"><ArrowLeft size={16} aria-hidden="true" /> Todos os clubes</Link>
            <p className="mt-6 text-sm font-bold uppercase tracking-widest text-white/85">{club.modality}</p>
            <h1 className="mt-2 max-w-3xl text-balance font-serif text-4xl font-semibold leading-tight md:text-6xl">{club.name}</h1>
            {club.tagline && <p className="mt-4 max-w-2xl text-pretty text-lg text-white/90 md:text-xl">{club.tagline}</p>}
            {(club.schedule || club.venue) && (
                <ul className="mt-6 flex flex-col gap-2 text-base text-white/90 sm:flex-row sm:flex-wrap sm:gap-x-8">
                    {club.schedule && <li className="inline-flex items-center gap-2"><Clock size={18} className="shrink-0" aria-hidden="true" /> {club.schedule}</li>}
                    {club.venue && <li className="inline-flex items-center gap-2"><MapPin size={18} className="shrink-0" aria-hidden="true" /> {club.venue}</li>}
                </ul>
            )}
        </div>
    </header>
);

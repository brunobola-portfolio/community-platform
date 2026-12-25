import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Clock } from 'lucide-react';
import { SafeImage } from '../ui/SafeImage';
import { clubPath } from '../../utils/share';
import type { PublicClub } from '../../utils/clubView';

interface ClubCardProps {
    club: PublicClub;
}

/** One club in the list: photo, what it is and when it meets. The whole card is the link. */
export const ClubCard: React.FC<ClubCardProps> = ({ club }) => (
    <Link
        to={clubPath(club.slug)}
        className="group flex flex-col overflow-hidden rounded-3xl border border-slate-900/10 bg-white shadow-xl shadow-slate-900/5 transition hover:border-brand-500/40 hover:shadow-2xl focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand-500 dark:border-white/10 dark:bg-dark-surface dark:shadow-none"
    >
        <div className="relative aspect-16/10 overflow-hidden bg-linear-to-br from-brand-700 to-brand-950">
            {club.imageUrl
                ? <SafeImage src={club.imageUrl} alt="" loading="lazy" className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105 motion-reduce:transform-none" />
                : <span aria-hidden="true" className="flex h-full items-center justify-center font-serif text-7xl font-semibold text-white/25">{club.name.charAt(0)}</span>}
        </div>
        <div className="flex flex-1 flex-col p-6">
            <p className="text-xs font-bold uppercase tracking-widest text-brand-700 dark:text-brand-400">{club.modality}</p>
            <h2 className="mt-1 font-serif text-2xl font-semibold text-slate-900 dark:text-white">{club.name}</h2>
            {club.tagline && <p className="mt-2 line-clamp-3 text-slate-600 dark:text-slate-400">{club.tagline}</p>}
            <div className="mt-auto flex items-end justify-between gap-4 pt-5 text-sm">
                {club.schedule
                    ? <span className="inline-flex min-w-0 items-start gap-2 text-slate-600 dark:text-slate-400"><Clock size={16} className="mt-0.5 shrink-0" aria-hidden="true" /> {club.schedule}</span>
                    : <span />}
                <ArrowRight size={18} aria-hidden="true" className="shrink-0 text-brand-700 transition-transform group-hover:translate-x-1 dark:text-brand-400" />
            </div>
        </div>
    </Link>
);

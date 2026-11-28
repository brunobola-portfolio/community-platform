import React from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from 'convex/react';
import { ListOrdered } from 'lucide-react';
import { api } from '../../convex/_generated/api';
import { tournamentPath } from '../../utils/share';
import { cn } from '../../utils/cn';

interface LiveTableLinkProps {
    slug: string;
    /** "banner" in the event dialog, "chip" on the agenda card. */
    variant: 'banner' | 'chip';
}

/**
 * Points from the agenda to the live table once the board has made the draw
 * and kept the results public. Renders nothing otherwise.
 */
export const LiveTableLink: React.FC<LiveTableLinkProps> = ({ slug, variant }) => {
    const slugs = useQuery(api.tournamentPublic.publicSlugs);
    if (!slugs?.includes(slug)) return null;
    if (variant === 'chip') {
        return (
            <Link to={tournamentPath(slug)} onClick={e => e.stopPropagation()} className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/10 px-2.5 py-0.5 text-xs font-semibold text-amber-800 ring-1 ring-amber-500/30 hover:bg-amber-500/20 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand-500 dark:text-amber-300">
                <ListOrdered size={13} aria-hidden="true" /> Classificação
            </Link>
        );
    }
    return (
        <Link to={tournamentPath(slug)} className={cn('flex items-center gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 transition hover:bg-amber-500/15 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand-500')}>
            <ListOrdered size={22} className="shrink-0 text-amber-700 dark:text-amber-300" aria-hidden="true" />
            <span className="flex-1">
                <span className="block font-semibold text-slate-900 dark:text-white">Jogos e classificação ao vivo</span>
                <span className="block text-sm text-slate-600 dark:text-slate-400">Resultados atualizados pela organização durante o torneio.</span>
            </span>
        </Link>
    );
};

import React, { useEffect, useState } from 'react';
import { useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { ChevronDown } from 'lucide-react';
import { api } from '../../convex/_generated/api';
import { cn } from '../../utils/cn';
import { Skeleton } from '../ui/Skeleton';
import { RankingTable } from './RankingTable';
import { CARD, SECTION_TITLE } from './linkStyles';

interface ClubRankingProps {
    slug: string;
}

/** The season ranking, one calendar year at a time. */
export const ClubRanking: React.FC<ClubRankingProps> = ({ slug }) => {
    const [picked, setPicked] = useState<number>();
    const data = useQuery(api.clubs.ranking, { slug, season: picked });
    // The previous year stays on screen while the next one loads, so the page does not jump
    const [last, setLast] = useState<FunctionReturnType<typeof api.clubs.ranking>>(null);
    useEffect(() => { if (data) setLast(data); }, [data]);
    const table = data ?? (data === undefined ? last : null);

    return (
        <section>
            <div className="flex items-center justify-between gap-4">
                <h2 className={SECTION_TITLE}>Ranking da época</h2>
                {table && table.seasons.length > 1 && (
                    <label className="relative shrink-0">
                        <span className="sr-only">Escolher o ano</span>
                        <select value={picked ?? table.season} onChange={e => setPicked(Number(e.target.value))} className="min-h-11 cursor-pointer appearance-none rounded-xl border border-slate-300 bg-white py-2 pl-4 pr-10 font-semibold text-slate-900 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand-500 dark:border-slate-700 dark:bg-dark-surface dark:text-white">
                            {table.seasons.map(year => <option key={year} value={year}>{year}</option>)}
                        </select>
                        <ChevronDown size={16} aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 dark:text-slate-400" />
                    </label>
                )}
            </div>
            <div className={cn(CARD, 'mt-4 overflow-hidden transition-opacity', data === undefined && table && 'opacity-60')} aria-busy={data === undefined}>
                {table === null && data === undefined && <div className="space-y-3 p-5"><Skeleton className="h-10" /><Skeleton className="h-10" /><Skeleton className="h-10" /></div>}
                {table === null && data === null && <p className="p-6 text-slate-600 dark:text-slate-400">O ranking ainda não tem torneios para mostrar.</p>}
                {table && (table.rows.length
                    ? <RankingTable key={table.season} season={table.season} rows={table.rows} />
                    : <p className="p-6 text-slate-600 dark:text-slate-400">Ainda não há pontos em {table.season}.</p>)}
            </div>
            {table && table.rows.length > 0 && <p className="mt-3 text-sm text-slate-600 dark:text-slate-400">Soma os torneios terminados em {table.season} que mostram os nomes dos jogadores. Com os mesmos pontos, fica à frente quem ganhou mais torneios.</p>}
        </section>
    );
};

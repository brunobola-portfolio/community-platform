import React from 'react';
import { Gift, Trophy } from 'lucide-react';
import { cn } from '../../utils/cn';
import type { PublicPrize } from '../../utils/raffleView';

interface PrizeListProps {
    prizes: readonly PublicPrize[];
    /** Prizes drawn but not announced yet on the big screen. */
    hidden?: ReadonlySet<string>;
    /** Prize on stage, outlined in the list. */
    activeId?: string;
    large?: boolean;
}

/** Prizes in order with the number that came out, or a dash while it is to be drawn. */
export const PrizeList: React.FC<PrizeListProps> = ({ prizes, hidden, activeId, large }) => (
    <ol className={cn('space-y-3', large && prizes.length > 8 && 'columns-2 gap-4')}>
        {prizes.map((p, i) => {
            const number = hidden?.has(p.id) ? undefined : p.winningNumber;
            return (
                <li
                    key={p.id}
                    className={cn(
                        'flex break-inside-avoid items-center gap-4 rounded-2xl border px-4 py-3',
                        number === undefined ? 'border-slate-200 bg-white dark:border-white/10 dark:bg-white/[0.03]' : 'border-emerald-600/40 bg-emerald-50 dark:border-emerald-400/40 dark:bg-emerald-500/10',
                        p.id === activeId && 'ring-2 ring-brand-500',
                    )}
                >
                    <span className={cn('flex shrink-0 items-center justify-center rounded-xl', large ? 'h-12 w-12' : 'h-10 w-10', number === undefined ? 'bg-slate-100 text-slate-500 dark:bg-white/5 dark:text-slate-400' : 'bg-emerald-600/15 text-emerald-700 dark:text-emerald-300')}>
                        {number === undefined ? <Gift size={large ? 24 : 18} aria-hidden="true" /> : <Trophy size={large ? 24 : 18} aria-hidden="true" />}
                    </span>
                    <span className="min-w-0 flex-1">
                        <span className={cn('block text-slate-500 dark:text-slate-400', large ? 'text-base' : 'text-xs')}>{i + 1}.º prémio</span>
                        <span className={cn('block font-semibold text-slate-900 dark:text-white', large ? 'break-words text-2xl leading-snug lg:line-clamp-2' : 'text-base')}>{p.name}</span>
                        {!large && p.setAside.length > 0 && number !== undefined && (
                            <span className="block text-xs text-slate-600 dark:text-slate-400">Sorteado de novo: antes saiu o {p.setAside.join(', ')}.</span>
                        )}
                    </span>
                    <span className="shrink-0 text-right">
                        {number === undefined
                            ? <span className={cn('text-slate-500 dark:text-slate-400', large ? 'text-xl' : 'text-sm')}>por sortear</span>
                            : <span className={cn('block font-bold tabular-nums text-emerald-800 dark:text-emerald-200', large ? 'text-5xl' : 'text-3xl')}><span className="sr-only">Saiu o número </span>{number}</span>}
                    </span>
                </li>
            );
        })}
    </ol>
);

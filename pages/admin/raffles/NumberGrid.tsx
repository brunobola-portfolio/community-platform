import React from 'react';
import { Check, CircleDollarSign } from 'lucide-react';
import type { TicketRow } from '../../../convex/lib/raffles/totals';
import { cn } from '../../../utils/cn';

interface NumberGridProps {
    from: number;
    to: number;
    sold: ReadonlyMap<number, TicketRow>;
    selected: ReadonlySet<number>;
    /** Free draws have no payments: a sold number is simply handed over. */
    free: boolean;
    canSell: boolean;
    onToggle: (n: number) => void;
    onOpen: (ticket: TicketRow) => void;
}

/**
 * One hundred numbers as buttons a thumb can hit. The state is always written
 * as well as coloured: "livre", "pago" and "deve" read the same in the sun,
 * on a cheap screen or without telling red from green.
 */
export const NumberGrid: React.FC<NumberGridProps> = ({ from, to, sold, selected, free, canSell, onToggle, onOpen }) => (
    <ul className="grid grid-cols-5 gap-1.5 sm:grid-cols-10 sm:gap-2" aria-label={`Números ${from} a ${to}`}>
        {Array.from({ length: to - from + 1 }, (_, i) => from + i).map(n => {
            const ticket = sold.get(n);
            const picked = !ticket && selected.has(n);
            const owes = ticket && !ticket.paid && !free;
            const state = ticket ? (free ? 'dado' : owes ? 'deve' : 'pago') : picked ? 'escolhido' : 'livre';
            return (
                <li key={n}>
                    <button
                        type="button"
                        aria-pressed={ticket ? undefined : picked}
                        aria-label={`Número ${n}, ${state}${ticket ? `, ${ticket.buyerName}` : ''}`}
                        title={ticket ? ticket.buyerName : undefined}
                        disabled={!ticket && !canSell}
                        onClick={() => (ticket ? onOpen(ticket) : onToggle(n))}
                        className={cn(
                            'flex h-14 w-full flex-col items-center justify-center rounded-xl border text-base font-semibold tabular-nums transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand-400 disabled:opacity-60',
                            !ticket && !picked && 'border-white/10 bg-white/[0.03] text-slate-200 hover:border-brand-500/60 hover:bg-brand-500/10',
                            picked && 'border-brand-400 bg-brand-600 text-white',
                            ticket && !owes && 'border-emerald-500/40 bg-emerald-500/15 text-emerald-100',
                            owes && 'border-dashed border-amber-400/70 bg-amber-500/15 text-amber-100',
                        )}
                    >
                        {n}
                        <span className="flex items-center gap-0.5 text-[11px] font-medium leading-tight">
                            {ticket && !owes && <Check size={10} aria-hidden="true" />}
                            {owes && <CircleDollarSign size={10} aria-hidden="true" />}
                            {state}
                        </span>
                    </button>
                </li>
            );
        })}
    </ul>
);

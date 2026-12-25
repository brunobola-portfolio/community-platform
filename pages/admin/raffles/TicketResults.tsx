import React from 'react';
import { useQuery } from 'convex/react';
import { ArrowRight, Loader2 } from 'lucide-react';
import { Button } from '../../../components/ui/UIComponents';
import { api } from '../../../convex/_generated/api';
import type { TicketRow } from '../../../convex/lib/raffles/totals';
import { cn } from '../../../utils/cn';
import type { AdminRaffle } from './types';

interface TicketResultsProps {
    raffle: AdminRaffle;
    text: string;
    /** The search is a number of this raffle: say so even when it is free. */
    typed?: number;
    onOpen: (ticket: TicketRow) => void;
    onShow: (n: number) => void;
}

/** What the search found: one line per number, opening the same card as the grid. */
export const TicketResults: React.FC<TicketResultsProps> = ({ raffle, text, typed, onOpen, onShow }) => {
    const found = useQuery(api.raffleTickets.search, { raffleId: raffle._id, text });
    if (found === undefined) return <div className="flex h-40 items-center justify-center text-slate-400"><Loader2 className="animate-spin" aria-label="A procurar" /></div>;
    const isFree = typed !== undefined && !found.some(t => t.number === typed);

    return (
        <div className="space-y-2" aria-live="polite">
            {isFree && (
                <div className="flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/[0.03] p-4 text-sm text-slate-200">
                    <span>O número <b className="tabular-nums text-white">{typed}</b> está livre.</span>
                    <Button variant="outline" onClick={() => onShow(typed)}>Ver na grelha <ArrowRight size={14} /></Button>
                </div>
            )}
            {found.map(t => (
                <button key={t.number} type="button" onClick={() => onOpen(t)} className="flex min-h-14 w-full items-center gap-4 rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3 text-left hover:bg-white/[0.06] focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand-500">
                    <span className="w-14 shrink-0 text-lg font-bold tabular-nums text-white">{t.number}</span>
                    <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium text-white">{t.buyerName}</span>
                        <span className="block truncate text-xs text-slate-400">{[t.buyerPhone, t.seller && `Vendedor: ${t.seller}`].filter(Boolean).join(' · ') || 'Sem telemóvel'}</span>
                    </span>
                    {raffle.ticketPrice > 0 && <span className={cn('shrink-0 text-xs font-semibold', t.paid ? 'text-emerald-300' : 'text-amber-300')}>{t.paid ? 'Pago' : 'Por pagar'}</span>}
                </button>
            ))}
            {!found.length && !isFree && <p className="rounded-2xl border border-dashed border-white/15 p-8 text-center text-sm text-slate-400">Nada encontrado para «{text}».</p>}
            {found.length >= 60 && <p className="text-center text-xs text-slate-400">São muitos resultados: escreva mais letras para encurtar a lista.</p>}
        </div>
    );
};

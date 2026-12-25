import React from 'react';
import { useQuery } from 'convex/react';
import { api } from '../../../convex/_generated/api';
import type { AdminRaffle } from './types';

interface TicketHistoryProps {
    raffle: AdminRaffle;
    number: number;
}

/** Who had a winning number before each change, and why it changed. */
export const TicketHistory: React.FC<TicketHistoryProps> = ({ raffle, number }) => {
    const records = useQuery(api.raffleTickets.history, { raffleId: raffle._id, number });
    if (!records?.length) return null;
    return (
        <section className="space-y-2">
            <h3 className="text-sm font-semibold text-white">Alterações depois do sorteio</h3>
            <ul className="space-y-2">
                {[...records].reverse().map(r => (
                    <li key={r.at} className="break-words rounded-xl border border-white/10 bg-black/20 p-3 text-sm text-slate-300">
                        Antes: <b className="text-white">{r.buyerName}</b>{r.buyerPhone && `, ${r.buyerPhone}`}{r.seller && `, vendedor ${r.seller}`}{raffle.ticketPrice > 0 && `, ${r.paid ? 'pago' : 'por pagar'}`}
                        <span className="block text-xs text-slate-400">{new Date(r.at).toLocaleString('pt-PT', { dateStyle: 'short', timeStyle: 'short' })} · {r.by} · Motivo: {r.reason}</span>
                    </li>
                ))}
            </ul>
        </section>
    );
};

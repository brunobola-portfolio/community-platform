import React from 'react';
import { useConvex, useQuery } from 'convex/react';
import { Download, Loader2 } from 'lucide-react';
import { Button } from '../../../components/ui/UIComponents';
import { api } from '../../../convex/_generated/api';
import { raffleCsv, raffleCsvName } from '../../../utils/raffleCsv';
import { downloadCsv } from '../../../utils/registrationsCsv';
import { formatMoney } from '../../../utils/raffleView';
import { useRun, type Notify } from '../tournaments/useRun';
import type { AdminRaffle } from './types';

interface TotalsViewProps {
    raffle: AdminRaffle;
    notify: Notify;
}

const Tile: React.FC<{ label: string; value: string; hint?: string }> = ({ label, value, hint }) => (
    <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
        <dt className="text-sm text-slate-400">{label}</dt>
        <dd className="mt-1 text-2xl font-semibold tabular-nums text-white">{value}{hint && <span className="mt-0.5 block text-xs font-normal text-slate-400">{hint}</span>}</dd>
    </div>
);

/** The cash box: how much should be in it, how much is missing and with whom. */
export const TotalsView: React.FC<TotalsViewProps> = ({ raffle, notify }) => {
    const convex = useConvex();
    const totals = useQuery(api.raffleTickets.totals, { raffleId: raffle._id });
    const { busy, run } = useRun(notify);
    const hasPrice = raffle.ticketPrice > 0;

    if (!totals) return <div className="flex justify-center py-16 text-slate-400"><Loader2 className="animate-spin" aria-label="A carregar" /></div>;

    const exportCsv = () => run(async () => {
        const rows = await convex.query(api.raffleTickets.exportRows, { raffleId: raffle._id });
        downloadCsv(raffleCsv(rows, raffle.ticketPrice), raffleCsvName(raffle.slug));
    }, 'Lista exportada. Tem nomes e telemóveis: guarde-a bem e apague-a quando já não precisar.');

    return (
        <div className="space-y-6">
            <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                <Tile label="Vendidos" value={String(totals.sold)} hint={`de ${raffle.ticketCount}`} />
                <Tile label="Livres" value={String(raffle.ticketCount - totals.sold)} />
                {hasPrice && <Tile label="Recebido" value={formatMoney(totals.received)} hint={`${totals.paid} pagos`} />}
                {hasPrice && <Tile label="Por receber" value={formatMoney(totals.pending)} hint={`${totals.sold - totals.paid} por pagar`} />}
            </dl>
            <section>
                <div className="mb-3 flex items-center justify-between gap-3">
                    <h3 className="text-lg font-semibold text-white">Por vendedor</h3>
                    <Button variant="outline" disabled={busy || !totals.sold} onClick={() => void exportCsv()}>{busy ? <Loader2 size={16} className="animate-spin" /> : <Download size={16} />} Exportar (Excel)</Button>
                </div>
                {totals.sellers.length ? (
                    <div className="custom-scrollbar overflow-x-auto rounded-2xl border border-white/10">
                        <table className="w-full text-left text-sm">
                            <thead className="bg-white/5 text-slate-400"><tr><th scope="col" className="p-3 font-medium">Vendedor</th><th scope="col" className="p-3 text-right font-medium">Vendidos</th>{hasPrice && <><th scope="col" className="p-3 text-right font-medium">Entregou</th><th scope="col" className="p-3 text-right font-medium">Falta</th></>}</tr></thead>
                            <tbody className="divide-y divide-white/5">
                                {totals.sellers.map(s => (
                                    <tr key={s.seller}>
                                        <th scope="row" className="p-3 font-medium text-white">{s.seller}</th>
                                        <td className="p-3 text-right tabular-nums text-slate-200">{s.sold}</td>
                                        {hasPrice && <><td className="p-3 text-right tabular-nums text-emerald-300">{formatMoney(s.received)}</td><td className="p-3 text-right tabular-nums text-amber-200">{s.pending ? formatMoney(s.pending) : '—'}</td></>}
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                ) : <p className="rounded-2xl border border-dashed border-white/15 p-8 text-center text-sm text-slate-400">As contas aparecem com a primeira venda.</p>}
            </section>
        </div>
    );
};

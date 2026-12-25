import React, { useState } from 'react';
import { useMutation, useQuery } from 'convex/react';
import { Check, Loader2, Phone } from 'lucide-react';
import { Button } from '../../../components/ui/UIComponents';
import { EmptyState } from '../../../components/ui/EmptyState';
import { STD_INPUT_CLASS } from '../constants';
import { api } from '../../../convex/_generated/api';
import { formatNumbers, MAX_PER_SALE } from '../../../convex/lib/raffles/numbers';
import { amount, type BuyerGroup } from '../../../convex/lib/raffles/totals';
import { normalize } from '../../../utils/text';
import { formatMoney, plural } from '../../../utils/raffleView';
import { cn } from '../../../utils/cn';
import { useRun, type Notify } from '../tournaments/useRun';
import { ConfirmAction } from '../tournaments/ConfirmAction';
import { wonNumbers } from '../../../convex/lib/raffles/amend';
import { hasReason, ReasonField } from './ReasonField';
import type { AdminRaffle } from './types';

interface UnpaidViewProps {
    raffle: AdminRaffle;
    notify: Notify;
}

const SHOWN = 100;
const keyOf = (g: BuyerGroup) => `${g.numbers[0]}-${g.numbers.length}`;

/** Who still owes, one line per person, with the phone at hand and one button to settle. */
export const UnpaidView: React.FC<UnpaidViewProps> = ({ raffle, notify }) => {
    const groups = useQuery(api.raffleTickets.unpaid, { raffleId: raffle._id });
    const setPaid = useMutation(api.raffleTickets.setPaid);
    const { busy, run } = useRun(notify);
    const [filter, setFilter] = useState('');
    const [explaining, setExplaining] = useState<BuyerGroup | null>(null);
    const [reason, setReason] = useState('');
    const [missing, setMissing] = useState(false);

    if (groups === undefined) return <div className="flex justify-center py-16 text-slate-400"><Loader2 className="animate-spin" aria-label="A carregar" /></div>;
    if (!groups.length) return <div className="rounded-2xl border border-white/10 bg-dark-surface"><EmptyState icon={Check} title="Está tudo pago" description={raffle.soldCount ? 'Todos os números vendidos estão pagos.' : 'Ainda não se vendeu nenhum número.'} /></div>;

    const q = normalize(filter.trim());
    const visible = q ? groups.filter(g => normalize(`${g.buyerName} ${g.seller ?? ''} ${g.buyerPhone ?? ''}`).includes(q)) : groups;
    const owed = visible.reduce((sum, g) => sum + g.numbers.length, 0);

    const won = wonNumbers(raffle.prizes);
    const close = () => { setExplaining(null); setReason(''); setMissing(false); };
    const settle = (group: BuyerGroup, why?: string) => run(async () => {
        // Somebody may hold more numbers than one transaction takes
        for (let i = 0; i < group.numbers.length; i += MAX_PER_SALE) {
            await setPaid({ raffleId: raffle._id, numbers: group.numbers.slice(i, i + MAX_PER_SALE), paid: true, reason: why });
        }
    }, `${group.buyerName} pagou ${formatMoney(amount(group.numbers.length, raffle.ticketPrice))}.`);

    return (
        <div className="space-y-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <input type="search" aria-label="Procurar por nome, telemóvel ou vendedor" placeholder="Nome, telemóvel ou vendedor" value={filter} onChange={e => setFilter(e.target.value)} className={cn(STD_INPUT_CLASS, 'h-12 text-base sm:flex-1')} />
                <p className="text-sm text-slate-300" role="status">Falta receber <b className="tabular-nums text-amber-200">{formatMoney(amount(owed, raffle.ticketPrice))}</b> de {plural(visible.length, 'pessoa', 'pessoas')}</p>
            </div>
            <ul className="space-y-2">
                {visible.slice(0, SHOWN).map(g => (
                    <li key={keyOf(g)} className="flex flex-col gap-3 rounded-2xl border border-white/10 bg-white/[0.03] p-4 sm:flex-row sm:items-center">
                        <div className="min-w-0 flex-1">
                            <p className="break-words font-medium text-white">{g.buyerName}</p>
                            <p className="text-sm text-slate-400">{plural(g.numbers.length, 'número', 'números')}: <span className="tabular-nums text-slate-200">{formatNumbers(g.numbers)}</span>{g.seller && ` · Vendedor: ${g.seller}`}</p>
                        </div>
                        <div className="flex items-center gap-2">
                            {g.buyerPhone && <a href={`tel:${g.buyerPhone.replace(/[^\d+]/g, '')}`} aria-label={`Ligar a ${g.buyerName}`} className="inline-flex h-11 items-center gap-2 rounded-xl border border-white/10 px-4 text-sm text-slate-200 hover:bg-white/5 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand-500"><Phone size={16} /> {g.buyerPhone}</a>}
                            <Button className="flex-1 sm:flex-none" disabled={busy} onClick={() => { if (g.numbers.some(n => won.has(n))) setExplaining(g); else void settle(g); }}><Check size={16} /> Pagou {formatMoney(amount(g.numbers.length, raffle.ticketPrice))}</Button>
                        </div>
                    </li>
                ))}
            </ul>
            {!visible.length && <p className="rounded-2xl border border-dashed border-white/15 p-8 text-center text-sm text-slate-400">Ninguém com esse nome tem números por pagar.</p>}
            {visible.length > SHOWN && <p className="text-center text-sm text-slate-400">Mostram-se {SHOWN} de {visible.length}. Procure pelo nome para encontrar os outros.</p>}
            {explaining && (
                <ConfirmAction icon={<Check size={20} />} eyebrow={explaining.buyerName} title="Este número já saiu num prémio" description={`Para marcar pago ${formatNumbers(explaining.numbers)}, escreva o motivo.`} confirmLabel="Marcar pago" busy={busy} onCancel={close}
                    onConfirm={() => { if (!hasReason(reason)) { setMissing(true); return; } void settle(explaining, reason).then(r => { if (r.ok) close(); }); }}>
                    <ReasonField value={reason} onChange={setReason} missing={missing} placeholder="Ex.: pagou ao levantar o prémio" />
                </ConfirmAction>
            )}
        </div>
    );
};

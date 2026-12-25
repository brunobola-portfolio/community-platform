import React, { useState } from 'react';
import { useMutation } from 'convex/react';
import { ListChecks, Loader2, Undo2 } from 'lucide-react';
import { Button, Modal } from '../../../components/ui/UIComponents';
import { Field } from '../components/Field';
import { STD_INPUT_CLASS } from '../constants';
import { api } from '../../../convex/_generated/api';
import { formatNumbers, parseNumbers } from '../../../convex/lib/raffles/numbers';
import { plural } from '../../../utils/raffleView';
import { cn } from '../../../utils/cn';
import { ConfirmAction } from '../tournaments/ConfirmAction';
import { useRun, type Notify } from '../tournaments/useRun';
import { wonNumbers } from '../../../convex/lib/raffles/amend';
import { hasReason, ReasonField } from './ReasonField';
import type { AdminRaffle } from './types';

interface BulkModalProps {
    raffle: AdminRaffle;
    notify: Notify;
    onClose: () => void;
}

type Action = 'paid' | 'unpaid' | 'void';

const ACTIONS: { id: Action; label: string; hint: string }[] = [
    { id: 'paid', label: 'Marcar pagos', hint: 'O vendedor entregou o dinheiro destes números.' },
    { id: 'unpaid', label: 'Marcar por pagar', hint: 'Foram marcados pagos por engano.' },
    { id: 'void', label: 'Anular vendas', hint: 'O vendedor devolveu números que não vendeu.' },
];
const FORM_ID = 'raffle-bulk-form';

/** Settling a notebook: "1-38 pagos, 39-50 devolvidos". Numbers nobody bought are skipped and counted. */
export const BulkModal: React.FC<BulkModalProps> = ({ raffle, notify, onClose }) => {
    const setPaid = useMutation(api.raffleTickets.setPaid);
    const voidSale = useMutation(api.raffleTickets.voidSale);
    const { busy, run } = useRun(notify);
    const canVoid = raffle.salesProblem === null || raffle.status === 'cancelled';
    const actions = ACTIONS.filter(a => (a.id === 'void' ? canVoid : raffle.ticketPrice > 0));
    const [action, setAction] = useState<Action | undefined>(actions[0]?.id);
    const [text, setText] = useState('');
    const [error, setError] = useState<string | null>(null);
    const [reason, setReason] = useState('');
    const [missing, setMissing] = useState(false);
    const [confirming, setConfirming] = useState<number[] | null>(null);

    const won = wonNumbers(raffle.prizes);
    const winners = (parseNumbers(text, raffle).numbers ?? []).filter(n => won.has(n));

    const submit = async (e: React.FormEvent) => {
        e.preventDefault();
        const parsed = parseNumbers(text, raffle);
        if (parsed.error !== undefined) { setError(parsed.error); return; }
        if (action === 'void') { setConfirming(parsed.numbers); return; }
        if (winners.length && !hasReason(reason)) { setMissing(true); return; }
        const paid = action === 'paid';
        const result = await run(
            () => setPaid({ raffleId: raffle._id, numbers: parsed.numbers, paid, ...(winners.length ? { reason } : {}) }),
            r => `${plural(r.changed, 'número marcado', 'números marcados')} ${paid ? (r.changed === 1 ? 'pago' : 'pagos') : 'por pagar'}.${r.notSold ? ` ${plural(r.notSold, 'não estava vendido', 'não estavam vendidos')}.` : ''}`,
        );
        if (result.ok) { setText(''); setError(null); setReason(''); setMissing(false); }
    };

    if (confirming) {
        return (
            <ConfirmAction icon={<Undo2 size={20} />} eyebrow="Anular vendas" title={`Anular ${plural(confirming.length, 'número', 'números')}?`} description={`${formatNumbers(confirming)}: os que estiverem vendidos voltam a ficar livres e perdem o nome do comprador.`} confirmLabel="Anular vendas" tone="danger" busy={busy} onCancel={() => setConfirming(null)}
                onConfirm={() => void run(() => voidSale({ raffleId: raffle._id, numbers: confirming }), r => `${plural(r.freed, 'número voltou', 'números voltaram')} a ficar livre${r.freed === 1 ? '' : 's'}.`).then(r => { if (r.ok) onClose(); })}>
                <p className="text-sm text-slate-400">Se algum estava pago, lembre-se de devolver o dinheiro.</p>
            </ConfirmAction>
        );
    }

    return (
        <Modal
            isOpen
            onClose={onClose}
            icon={<ListChecks size={20} />}
            eyebrow="Tratar vários"
            title="Acertar um caderno"
            description="Escreva os números e diga o que lhes aconteceu."
            size="md"
            footer={
                <div className="flex justify-end gap-3">
                    <Button type="button" variant="ghost" onClick={onClose} disabled={busy}>Fechar</Button>
                    <Button type="submit" form={FORM_ID} disabled={busy || !action}>{busy ? <Loader2 size={16} className="animate-spin" /> : ACTIONS.find(a => a.id === action)?.label ?? 'Guardar'}</Button>
                </div>
            }
        >
            <form id={FORM_ID} noValidate onSubmit={e => void submit(e)} className="space-y-4">
                <Field label="Números" hint="Por exemplo 1-38, ou 3, 7, 12."><input required autoComplete="off" value={text} onChange={e => { setText(e.target.value); setError(null); }} placeholder="1-50" className={cn(STD_INPUT_CLASS, 'text-lg')} /></Field>
                <fieldset className="space-y-2">
                    <legend className="sr-only">O que fazer</legend>
                    {actions.map(a => (
                        <label key={a.id} className={cn('flex min-h-14 cursor-pointer items-center gap-3 rounded-xl border p-3 text-sm', action === a.id ? 'border-brand-500 bg-brand-500/15' : 'border-white/10 hover:bg-white/5')}>
                            <input type="radio" name="raffle-bulk" checked={action === a.id} onChange={() => setAction(a.id)} className="h-5 w-5 accent-brand-500" />
                            <span><span className="block font-medium text-white">{a.label}</span><span className="text-xs text-slate-400">{a.hint}</span></span>
                        </label>
                    ))}
                    {!actions.length && <p className="text-sm text-slate-400">Este sorteio já começou e é grátis: não há nada a acertar.</p>}
                </fieldset>
                {winners.length > 0 && (
                    <div className="space-y-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4">
                        <p className="text-sm text-amber-100">{winners.length === 1 ? `O número ${winners[0]} já saiu num prémio.` : `Os números ${formatNumbers(winners)} já saíram em prémios.`} Para mudar o pagamento, escreva o motivo.</p>
                        <ReasonField value={reason} onChange={setReason} missing={missing} placeholder="Ex.: o vendedor só entregou o dinheiro hoje" />
                    </div>
                )}
                {error && <p role="alert" className="rounded-xl border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-300">{error}</p>}
            </form>
        </Modal>
    );
};

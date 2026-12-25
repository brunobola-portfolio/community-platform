import React, { useState } from 'react';
import { useMutation } from 'convex/react';
import { Loader2, MessageCircle, Phone, Ticket, Undo2 } from 'lucide-react';
import { Button, Modal } from '../../../components/ui/UIComponents';
import { Field } from '../components/Field';
import { STD_INPUT_CLASS } from '../constants';
import { api } from '../../../convex/_generated/api';
import type { TicketRow } from '../../../convex/lib/raffles/totals';
import { formatMoney } from '../../../utils/raffleView';
import { cn } from '../../../utils/cn';
import { ConfirmAction } from '../tournaments/ConfirmAction';
import { useRun, type Notify } from '../tournaments/useRun';
import { wonNumbers } from '../../../convex/lib/raffles/amend';
import { hasReason, ReasonField } from './ReasonField';
import { receiptUrl } from './SellModal';
import { TicketHistory } from './TicketHistory';
import type { AdminRaffle } from './types';

interface TicketModalProps {
    raffle: AdminRaffle;
    ticket: TicketRow;
    notify: Notify;
    onClose: () => void;
}

const FORM_ID = 'raffle-ticket-form';

/** One number already sold: who has it, whether it is paid, and how to correct or take it back. */
export const TicketModal: React.FC<TicketModalProps> = ({ raffle, ticket, notify, onClose }) => {
    const correct = useMutation(api.raffleTickets.correct);
    const setPaid = useMutation(api.raffleTickets.setPaid);
    const voidSale = useMutation(api.raffleTickets.voidSale);
    const { busy, run } = useRun(notify);
    const [name, setName] = useState(ticket.buyerName);
    const [phone, setPhone] = useState(ticket.buyerPhone ?? '');
    const [seller, setSeller] = useState(ticket.seller ?? '');
    const [voiding, setVoiding] = useState(false);
    const [reason, setReason] = useState('');
    const [missing, setMissing] = useState(false);
    const won = wonNumbers(raffle.prizes).has(ticket.number);
    const target = { raffleId: raffle._id, numbers: [ticket.number] };
    const canVoid = raffle.salesProblem === null || raffle.status === 'cancelled';
    const dirty = name.trim() !== ticket.buyerName || phone.trim() !== (ticket.buyerPhone ?? '') || seller.trim() !== (ticket.seller ?? '');

    const act = async (work: () => Promise<unknown>, done: string) => {
        const result = await run(work, done);
        if (result.ok) onClose();
    };

    /** A number that won only changes with the reason written down. */
    const change = (work: () => Promise<unknown>, done: string) => {
        if (won && !hasReason(reason)) { setMissing(true); return; }
        void act(work, done);
    };
    const why = won ? { reason } : {};

    if (voiding) {
        return (
            <ConfirmAction icon={<Undo2 size={20} />} eyebrow={`Número ${ticket.number}`} title="Anular esta venda?" description={`O número ${ticket.number} volta a ficar livre e deixa de estar em nome de ${ticket.buyerName}.`} confirmLabel="Anular venda" tone="danger" busy={busy} onCancel={() => setVoiding(false)} onConfirm={() => void act(() => voidSale(target), `Venda anulada. O número ${ticket.number} está livre.`)}>
                {ticket.paid && raffle.ticketPrice > 0 && <p className="text-sm text-amber-200">Este número está pago: não se esqueça de devolver {formatMoney(raffle.ticketPrice)}.</p>}
            </ConfirmAction>
        );
    }

    return (
        <Modal
            isOpen
            onClose={onClose}
            icon={<Ticket size={20} />}
            eyebrow={raffle.ticketPrice === 0 ? 'Número entregue' : ticket.paid ? 'Vendido e pago' : 'Vendido, por pagar'}
            title={`Número ${ticket.number}`}
            description={ticket.buyerName}
            size="md"
            footer={
                <div className="flex flex-wrap justify-end gap-3">
                    {canVoid && <Button type="button" variant="ghost" className="mr-auto text-red-300 hover:text-red-200" disabled={busy} onClick={() => setVoiding(true)}><Undo2 size={16} /> Anular venda</Button>}
                    {dirty
                        ? <Button type="submit" form={FORM_ID} disabled={busy}>{busy ? <Loader2 size={16} className="animate-spin" /> : 'Guardar dados'}</Button>
                        : <Button type="button" variant="outline" onClick={onClose}>Fechar</Button>}
                </div>
            }
        >
            <div className="space-y-5">
                <div className="flex flex-wrap gap-2">
                    {raffle.ticketPrice > 0 && (
                        <Button variant={ticket.paid ? 'outline' : 'default'} disabled={busy} onClick={() => change(() => setPaid({ ...target, ...why, paid: !ticket.paid }), ticket.paid ? `Número ${ticket.number} por pagar.` : `Número ${ticket.number} pago.`)}>
                            {ticket.paid ? 'Afinal não pagou' : `Marcar pago (${formatMoney(raffle.ticketPrice)})`}
                        </Button>
                    )}
                    {ticket.buyerPhone && <a href={`tel:${ticket.buyerPhone.replace(/[^\d+]/g, '')}`} className="inline-flex h-11 items-center gap-2 rounded-2xl border border-slate-700 px-5 text-sm font-medium text-slate-200 hover:bg-white/5 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand-500"><Phone size={16} /> Ligar</a>}
                    {raffle.status !== 'cancelled' && <Button variant="outline" onClick={() => window.open(receiptUrl(raffle, [ticket.number]), '_blank', 'noopener')}><MessageCircle size={16} /> Enviar por WhatsApp</Button>}
                </div>
                <form id={FORM_ID} noValidate onSubmit={e => { e.preventDefault(); change(() => correct({ ...target, ...why, buyerName: name, buyerPhone: phone.trim() || undefined, seller: seller.trim() || undefined }), `Número ${ticket.number} corrigido.`); }} className="space-y-4">
                    <Field label="Nome de quem comprou"><input required maxLength={100} autoComplete="off" value={name} onChange={e => setName(e.target.value)} className={cn(STD_INPUT_CLASS, 'text-base')} /></Field>
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <Field label="Telemóvel"><input type="tel" inputMode="tel" autoComplete="off" maxLength={40} value={phone} onChange={e => setPhone(e.target.value)} className={cn(STD_INPUT_CLASS, 'text-base')} /></Field>
                        <Field label="Vendedor"><input maxLength={80} autoComplete="off" value={seller} onChange={e => setSeller(e.target.value)} className={cn(STD_INPUT_CLASS, 'text-base')} /></Field>
                    </div>
                    {won && (
                        <div className="space-y-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4">
                            <p className="text-sm text-amber-100">Este número já saiu num prémio. Para mudar os dados ou o pagamento, escreva primeiro o motivo.</p>
                            <ReasonField value={reason} onChange={setReason} missing={missing} placeholder="Ex.: o nome estava mal escrito no talão" />
                        </div>
                    )}
                </form>
                {won && <TicketHistory raffle={raffle} number={ticket.number} />}
            </div>
        </Modal>
    );
};

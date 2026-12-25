import React, { useState } from 'react';
import { useQuery } from 'convex/react';
import { Printer } from 'lucide-react';
import { Button, Modal } from '../../../components/ui/UIComponents';
import { useData } from '../../../context/DataContext';
import { Field } from '../components/Field';
import { STD_INPUT_CLASS } from '../constants';
import { api } from '../../../convex/_generated/api';
import { formatNumbers, inRange, lastNumber } from '../../../convex/lib/raffles/numbers';
import { printDoorList } from '../../../utils/doorList';
import { MAX_PRINT, recordSheetHtml, ticketsHtml, type RafflePrintContext } from '../../../utils/rafflePrint';
import { plural, rafflePath } from '../../../utils/raffleView';
import { absoluteUrl, formatEventDate } from '../../../utils/share';
import { cn } from '../../../utils/cn';
import type { Notify } from '../tournaments/useRun';
import type { AdminRaffle } from './types';

interface PrintModalProps {
    raffle: AdminRaffle;
    notify: Notify;
    onClose: () => void;
}

const PAPERS = [
    { id: 'tickets', label: 'Bilhetes com talão', hint: '7 por folha A4: o comprador leva o bilhete, o vendedor guarda o talão.', html: ticketsHtml },
    { id: 'record', label: 'Folha de registo', hint: 'Uma linha por número para escrever nome, telemóvel e pago.', html: recordSheetHtml },
] as const;

/** Paper for the sellers, by interval: one notebook each. */
export const PrintModal: React.FC<PrintModalProps> = ({ raffle, notify, onClose }) => {
    const { settings } = useData();
    const last = lastNumber(raffle);
    const [paper, setPaper] = useState<(typeof PAPERS)[number]['id']>('tickets');
    const [from, setFrom] = useState(String(raffle.firstNumber));
    const [to, setTo] = useState(String(Math.min(last, raffle.firstNumber + 49)));
    const [a, b] = [Number(from), Number(to)];
    const problem = !/^\d+$/.test(from) || !/^\d+$/.test(to) || !inRange(raffle, a) || !inRange(raffle, b)
        ? `Escolha números entre ${raffle.firstNumber} e ${last}.`
        : a > b ? 'O primeiro número tem de ser menor do que o último.'
            : b - a + 1 > MAX_PRINT ? `Imprima no máximo ${MAX_PRINT} números de cada vez.` : null;

    const sold = useQuery(api.raffleTickets.soldNumbers, problem ? 'skip' : { raffleId: raffle._id, from: a, to: b });

    const print = () => {
        const context: RafflePrintContext = {
            // The print window has no base URL of its own: give it an absolute one
            brand: { siteName: settings.siteName, logoUrl: settings.logoUrl ? new URL(settings.logoUrl, window.location.origin).href : undefined, color: settings.brandColor },
            title: raffle.title,
            when: raffle.drawDate ? formatEventDate(raffle.drawDate) : '',
            prizes: raffle.prizes.map(p => p.name),
            ticketPrice: raffle.ticketPrice,
            permitReference: raffle.permitReference,
            url: absoluteUrl(rafflePath(raffle.slug)),
            from: a,
            to: b,
            sold,
        };
        const html = PAPERS.find(p => p.id === paper)!.html(context);
        if (!printDoorList(html)) notify('O browser bloqueou a janela de impressão. Permita janelas para este site e tente de novo.', 'error');
    };

    return (
        <Modal
            isOpen
            onClose={onClose}
            icon={<Printer size={20} />}
            eyebrow="Imprimir"
            title="Papel para os vendedores"
            description="Imprima um intervalo por vendedor. Os bilhetes levam um código QR para a página do sorteio."
            size="md"
            footer={<div className="flex justify-end gap-3"><Button variant="ghost" onClick={onClose}>Fechar</Button><Button disabled={problem !== null || sold === undefined} onClick={print}><Printer size={16} /> Imprimir</Button></div>}
        >
            <div className="space-y-4">
                <fieldset className="space-y-2">
                    <legend className="sr-only">O que imprimir</legend>
                    {PAPERS.map(p => (
                        <label key={p.id} className={cn('flex min-h-14 cursor-pointer items-center gap-3 rounded-xl border p-3 text-sm', paper === p.id ? 'border-brand-500 bg-brand-500/15' : 'border-white/10 hover:bg-white/5')}>
                            <input type="radio" name="raffle-paper" checked={paper === p.id} onChange={() => setPaper(p.id)} className="h-5 w-5 accent-brand-500" />
                            <span><span className="block font-medium text-white">{p.label}</span><span className="text-xs text-slate-400">{p.hint}</span></span>
                        </label>
                    ))}
                </fieldset>
                <div className="grid grid-cols-2 gap-4">
                    <Field label="Do número"><input inputMode="numeric" value={from} onChange={e => setFrom(e.target.value)} className={cn(STD_INPUT_CLASS, 'text-base')} /></Field>
                    <Field label="Ao número"><input inputMode="numeric" value={to} onChange={e => setTo(e.target.value)} className={cn(STD_INPUT_CLASS, 'text-base')} /></Field>
                </div>
                {problem && <p role="alert" className="text-sm text-amber-200">{problem}</p>}
                {!!sold?.length && <p role="status" className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-100">{plural(sold.length, 'número já está vendido', 'números já estão vendidos')}: {formatNumbers(sold, 12)}. No papel {sold.length === 1 ? 'sai marcado' : 'saem marcados'} como vendido{sold.length === 1 ? '' : 's'}.</p>}
                {raffle.status === 'draft' && <p className="text-sm text-slate-400">O código QR só abre a página depois de abrir as vendas.</p>}
            </div>
        </Modal>
    );
};

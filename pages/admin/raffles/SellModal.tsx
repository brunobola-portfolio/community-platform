import React, { useState } from 'react';
import { useMutation } from 'convex/react';
import { CheckCircle2, Loader2, MessageCircle, ShoppingBag } from 'lucide-react';
import { Button, Modal } from '../../../components/ui/UIComponents';
import { Field } from '../components/Field';
import { STD_INPUT_CLASS } from '../constants';
import { api } from '../../../convex/_generated/api';
import { formatNumbers, MAX_PER_SALE, parseNumbers } from '../../../convex/lib/raffles/numbers';
import { amount } from '../../../convex/lib/raffles/totals';
import { absoluteUrl, whatsappShareUrl } from '../../../utils/share';
import { formatMoney, plural, rafflePath } from '../../../utils/raffleView';
import { cn } from '../../../utils/cn';
import { errorText, type Notify } from '../tournaments/useRun';
import type { AdminRaffle, SellerMemory } from './types';

interface SellModalProps {
    raffle: AdminRaffle;
    /** Picked in the grid; without them the dialog asks which. */
    numbers?: number[];
    memory: SellerMemory;
    notify: Notify;
    onClose: () => void;
    onSold: () => void;
}

type Mode = 'range' | 'next' | 'random';
const MODES: { id: Mode; label: string; hint: string }[] = [
    { id: 'range', label: 'Intervalo', hint: 'Para um caderno: 1-50.' },
    { id: 'next', label: 'Próximos livres', hint: 'Os mais baixos que ainda há.' },
    { id: 'random', label: 'Ao acaso', hint: 'Espalhados pelos livres.' },
];
const FORM_ID = 'raffle-sell-form';

/** Message with the buyer's own numbers, so they need no paper ticket. */
export const receiptUrl = (raffle: AdminRaffle, numbers: number[]) =>
    whatsappShareUrl(`Os seus números no sorteio *${raffle.title}*: ${formatNumbers(numbers, 60)}. Boa sorte!`, absoluteUrl(rafflePath(raffle.slug)));

export const SellModal: React.FC<SellModalProps> = ({ raffle, numbers, memory, notify, onClose, onSold }) => {
    const sell = useMutation(api.raffleTickets.sell);
    const [mode, setMode] = useState<Mode>('range');
    const [which, setWhich] = useState('');
    const [count, setCount] = useState('1');
    const [name, setName] = useState('');
    const [phone, setPhone] = useState('');
    // Never ticked for the seller: a forgotten "unpaid" shows up in Por pagar, a forgotten "paid" is money nobody looks for
    const [paid, setPaid] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [saving, setSaving] = useState(false);
    const [sale, setSale] = useState<{ numbers: number[]; to: string } | null>(null);
    const hasPrice = raffle.ticketPrice > 0;
    const parsed = numbers ? { numbers } : mode === 'range' && which.trim() ? parseNumbers(which, raffle) : undefined;
    const howMany = numbers || mode === 'range' ? parsed?.numbers?.length ?? 0 : /^\d+$/.test(count) ? Number(count) : 0;

    const buildPick = () => {
        if (numbers) return { kind: 'numbers' as const, numbers };
        if (mode === 'range') {
            const result = parseNumbers(which, raffle);
            if (result.error !== undefined) throw new Error(result.error);
            return { kind: 'numbers' as const, numbers: result.numbers };
        }
        if (howMany < 1 || howMany > MAX_PER_SALE) throw new Error(`Escreva quantos números são, de 1 a ${MAX_PER_SALE}.`);
        return { kind: mode, count: howMany };
    };

    const submit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!name.trim() && !memory.seller.trim()) { setError('Escreva o nome de quem comprou (ou o do vendedor, se for um caderno).'); return; }
        let pick;
        try { pick = buildPick(); } catch (err) { setError(err instanceof Error ? err.message : ''); return; }
        setSaving(true);
        setError(null);
        try {
            const result = await sell({ raffleId: raffle._id, pick, buyerName: name, buyerPhone: phone.trim() || undefined, seller: memory.seller.trim() || undefined, paid });
            const to = name.trim() || memory.seller.trim();
            onSold();
            if (numbers) { notify(`Vendido a ${to}: ${formatNumbers(result.numbers)}${hasPrice ? `, ${paid ? 'pago' : 'por pagar'}` : ''}.`); onClose(); }
            else setSale({ numbers: result.numbers, to });
        } catch (err) {
            setError(errorText(err, 'Não foi possível gravar a venda. Verifique a ligação e repita.'));
        } finally {
            setSaving(false);
        }
    };

    if (sale) {
        return (
            <Modal isOpen onClose={onClose} icon={<CheckCircle2 size={20} />} eyebrow="Venda gravada" title={`Números de ${sale.to}`} size="sm"
                footer={<div className="flex gap-3"><Button variant="outline" className="flex-1" onClick={() => { setSale(null); setWhich(''); setPaid(false); setName(''); setPhone(''); }}>Vender mais</Button><Button className="flex-1" onClick={onClose}>Fechar</Button></div>}>
                <div className="space-y-4 text-center">
                    <p className="text-3xl font-bold tabular-nums text-white">{formatNumbers(sale.numbers, 40)}</p>
                    <p className="text-sm text-slate-400">{plural(sale.numbers.length, 'número', 'números')}{hasPrice && ` · ${formatMoney(amount(sale.numbers.length, raffle.ticketPrice))}, ${paid ? 'pago' : 'por pagar'}`}</p>
                    <Button variant="outline" onClick={() => window.open(receiptUrl(raffle, sale.numbers), '_blank', 'noopener')}><MessageCircle size={16} /> Enviar os números por WhatsApp</Button>
                </div>
            </Modal>
        );
    }

    return (
        <Modal
            isOpen
            onClose={onClose}
            icon={<ShoppingBag size={20} />}
            eyebrow={numbers ? plural(numbers.length, 'número escolhido', 'números escolhidos') : 'Vender vários'}
            title={numbers ? `Vender ${formatNumbers(numbers, 5)}` : 'Que números?'}
            size="md"
            footer={
                <div className="space-y-3">
                    {/* Next to the button that caused it: at the end of the form a phone hides it below the fold */}
                    {error && <p role="alert" className="rounded-xl border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-300">{error}</p>}
                    <div className="flex items-center gap-3">
                        <p className="flex-1 text-sm text-slate-300" role="status">{howMany > 0 && <>{plural(howMany, 'número', 'números')}{hasPrice && <b className="block text-white">{formatMoney(amount(howMany, raffle.ticketPrice))}</b>}</>}</p>
                        <Button type="button" variant="ghost" onClick={onClose} disabled={saving}>Cancelar</Button>
                        <Button type="submit" form={FORM_ID} disabled={saving} className="min-w-[120px]">{saving ? <Loader2 size={16} className="animate-spin" /> : 'Vender'}</Button>
                    </div>
                </div>
            }
        >
            <form id={FORM_ID} noValidate onSubmit={e => void submit(e)} className="space-y-4">
                {!numbers && (
                    <>
                        <div role="radiogroup" aria-label="Como escolher os números" className="grid grid-cols-3 gap-2">
                            {MODES.map(m => <button key={m.id} type="button" role="radio" aria-checked={mode === m.id} onClick={() => { setMode(m.id); setError(null); }} className={cn('min-h-12 rounded-xl border px-2 text-sm font-medium focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand-500', mode === m.id ? 'border-brand-500 bg-brand-500/20 text-white' : 'border-white/10 text-slate-300 hover:bg-white/5')}>{m.label}</button>)}
                        </div>
                        {mode === 'range'
                            ? <Field label="Números" hint={parsed && 'error' in parsed && parsed.error ? parsed.error : 'Por exemplo 1-50, ou 3, 7, 12.'}><input required autoComplete="off" value={which} onChange={e => { setWhich(e.target.value); setError(null); }} placeholder="1-50" className={cn(STD_INPUT_CLASS, 'text-lg')} /></Field>
                            : <Field label="Quantos números" hint={MODES.find(m => m.id === mode)?.hint}><input required inputMode="numeric" value={count} onChange={e => { setCount(e.target.value); setError(null); }} className={cn(STD_INPUT_CLASS, 'text-lg')} /></Field>}
                    </>
                )}
                <Field label="Nome de quem comprou" hint={!numbers && mode === 'range' ? 'Num caderno, deixe vazio e escreva só o vendedor.' : undefined}><input maxLength={100} autoComplete="off" value={name} onChange={e => { setName(e.target.value); setError(null); }} className={cn(STD_INPUT_CLASS, 'text-base')} /></Field>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <Field label="Telemóvel (opcional)" hint="Para avisar se ganhar."><input type="tel" inputMode="tel" autoComplete="off" maxLength={40} value={phone} onChange={e => setPhone(e.target.value)} className={cn(STD_INPUT_CLASS, 'text-base')} /></Field>
                    <Field label="Vendedor (opcional)" hint="Fica escrito para a venda seguinte."><input maxLength={80} autoComplete="off" value={memory.seller} onChange={e => { memory.setSeller(e.target.value); setError(null); }} className={cn(STD_INPUT_CLASS, 'text-base')} /></Field>
                </div>
                {hasPrice && (
                    <label className="flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border border-white/10 bg-black/20 p-3 text-sm text-slate-200">
                        <input type="checkbox" checked={paid} onChange={e => setPaid(e.target.checked)} className="h-5 w-5 accent-emerald-500" />
                        Já pagou
                    </label>
                )}
            </form>
        </Modal>
    );
};

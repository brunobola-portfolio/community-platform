import React, { useState } from 'react';
import { useMutation, useQuery } from 'convex/react';
import { Gift, Loader2 } from 'lucide-react';
import { Button, Modal } from '../../../components/ui/UIComponents';
import { AdminSelect } from '../components/AdminSelect';
import { Field } from '../components/Field';
import { MediaStudio } from '../editors/MediaStudio';
import { STD_INPUT_CLASS } from '../constants';
import { api } from '../../../convex/_generated/api';
import type { Id } from '../../../convex/_generated/dataModel';
import { formatEventDate } from '../../../utils/share';
import { slugify } from '../../../utils/text';
import { cn } from '../../../utils/cn';
import { errorText, type Notify } from '../tournaments/useRun';
import { PermitNotice } from './PermitNotice';
import { PrizesEditor } from './PrizesEditor';
import { formOf, formProblem, parsePrice, toFields, type RaffleForm } from './raffleForm';
import type { AdminRaffle } from './types';

interface RaffleFormModalProps {
    raffle?: AdminRaffle;
    notify: Notify;
    onClose: () => void;
    onSaved: (id: Id<'raffles'>) => void;
}

const FORM_ID = 'raffle-form';
const COUNTS = ['100', '200', '500', '1000'];

/** Name, prizes, how many numbers, price and date; everything else waits under "Mais opções". */
export const RaffleFormModal: React.FC<RaffleFormModalProps> = ({ raffle, notify, onClose, onSaved }) => {
    const create = useMutation(api.raffles.create);
    const update = useMutation(api.raffles.update);
    const options = useQuery(api.raffles.formOptions);
    const [original] = useState<RaffleForm>(() => formOf(raffle));
    const [form, setForm] = useState<RaffleForm>(original);
    const [error, setError] = useState<string | null>(null);
    const [saving, setSaving] = useState(false);
    const set = (changes: Partial<RaffleForm>) => { setForm(f => ({ ...f, ...changes })); setError(null); };
    const started = original.prizes.some(p => p.locked);
    const selling = parsePrice(form.price) > 0;

    const submit = async (e: React.FormEvent) => {
        e.preventDefault();
        const problem = formProblem(form, options?.mustPickClub ?? false);
        if (problem) { setError(problem); return; }
        setSaving(true);
        try {
            const fields = toFields(form, original);
            const id = raffle ? raffle._id : await create({ slug: slugify(form.title).slice(0, 80), fields });
            if (raffle) await update({ id, fields });
            notify(raffle ? 'Alterações guardadas.' : 'Sorteio criado. Quando estiver pronto, abra as vendas.');
            onSaved(id);
        } catch (err) {
            setError(errorText(err, 'Não foi possível guardar o sorteio.'));
        } finally {
            setSaving(false);
        }
    };

    const clubField = !!options?.clubs.length && (
        <Field label={options.mustPickClub ? 'Clube' : 'Clube (opcional)'}>
            <AdminSelect required={options.mustPickClub} value={form.clubId} onChange={e => set({ clubId: e.target.value })}>
                <option value="">{options.mustPickClub ? 'Escolha o clube' : 'Da associação'}</option>
                {options.clubs.map(c => <option key={c._id} value={c._id}>{c.name}</option>)}
            </AdminSelect>
        </Field>
    );

    return (
        <Modal
            isOpen
            onClose={onClose}
            icon={<Gift size={20} />}
            eyebrow={raffle ? 'Sorteio' : 'Novo sorteio'}
            title={raffle ? 'Editar sorteio' : 'Criar um sorteio de prémios'}
            description={raffle ? 'Os números já vendidos e os resultados ficam sempre protegidos.' : 'Fica em rascunho até abrir as vendas. Pode corrigir tudo antes disso.'}
            size="lg"
            footer={
                <div className="flex justify-end gap-3">
                    <Button type="button" variant="ghost" onClick={onClose} disabled={saving}>Cancelar</Button>
                    <Button type="submit" form={FORM_ID} disabled={saving} className="min-w-[140px]">{saving ? <Loader2 size={16} className="animate-spin" /> : raffle ? 'Guardar' : 'Criar sorteio'}</Button>
                </div>
            }
        >
            <form id={FORM_ID} noValidate onSubmit={e => void submit(e)} className="space-y-5">
                <Field label="Nome do sorteio"><input required maxLength={120} value={form.title} onChange={e => set({ title: e.target.value })} placeholder="Ex.: Sorteio de Natal" className={STD_INPUT_CLASS} /></Field>
                <PrizesEditor prizes={form.prizes} onChange={prizes => set({ prizes })} />
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                        <Field label="Quantos números"><input required inputMode="numeric" disabled={started} value={form.ticketCount} onChange={e => set({ ticketCount: e.target.value })} className={cn(STD_INPUT_CLASS, 'disabled:opacity-60')} /></Field>
                        {!started && (
                            <div className="mt-2 grid grid-cols-4 gap-2" role="group" aria-label="Quantidades habituais">
                                {COUNTS.map(c => <button key={c} type="button" aria-pressed={form.ticketCount === c} onClick={() => set({ ticketCount: c })} className={cn('h-11 rounded-xl border text-sm tabular-nums focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand-500', form.ticketCount === c ? 'border-brand-500 bg-brand-500/20 text-white' : 'border-white/10 text-slate-300 hover:bg-white/5')}>{c}</button>)}
                            </div>
                        )}
                    </div>
                    <Field label="Preço de cada número (€)" hint="0 ou vazio: participação grátis."><input inputMode="decimal" disabled={started} value={form.price} onChange={e => set({ price: e.target.value })} placeholder="1,00" className={cn(STD_INPUT_CLASS, 'disabled:opacity-60')} /></Field>
                </div>
                <Field label="Dia e hora do sorteio" hint="Pode deixar vazio e decidir depois."><input type="datetime-local" value={form.drawDate} onChange={e => set({ drawDate: e.target.value })} className={cn(STD_INPUT_CLASS, 'scheme-dark')} /></Field>
                {options?.mustPickClub && clubField}
                {selling && (
                    <div className="space-y-4">
                        <PermitNotice />
                        <Field label="Referência da autorização (opcional)" hint="Aparece nos bilhetes e na página do sorteio."><input maxLength={120} value={form.permitReference} onChange={e => set({ permitReference: e.target.value })} placeholder="Ex.: Licença n.º 12/2026" className={STD_INPUT_CLASS} /></Field>
                    </div>
                )}
                <details className="rounded-xl border border-white/10 bg-white/5 p-4">
                    <summary className="cursor-pointer rounded-sm text-sm font-semibold text-slate-300 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand-500">Mais opções: cartaz, descrição, evento e primeiro número</summary>
                    <div className="mt-4 space-y-4">
                        <MediaStudio label="Cartaz ou fotografia dos prémios" imageUrl={form.imageUrl} onChange={imageUrl => set({ imageUrl })} />
                        <Field label="Descrição"><textarea maxLength={2000} value={form.description} onChange={e => set({ description: e.target.value })} placeholder="Para que serve o dinheiro, como se entregam os prémios…" className={cn(STD_INPUT_CLASS, 'h-28')} /></Field>
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                            {!options?.mustPickClub && clubField}
                            <Field label="Evento onde se sorteia"><AdminSelect value={form.eventId} onChange={e => set({ eventId: e.target.value })}>
                                <option value="">Nenhum</option>
                                {form.eventId && !options?.events.some(e => e._id === form.eventId) && <option value={form.eventId}>Evento atual</option>}
                                {options?.events.map(e => <option key={e._id} value={e._id}>{e.title} — {formatEventDate(e.date)}</option>)}
                            </AdminSelect></Field>
                            <Field label="Primeiro número" hint="Mude só se os bilhetes já estiverem numerados."><input inputMode="numeric" disabled={started} value={form.firstNumber} onChange={e => set({ firstNumber: e.target.value })} className={cn(STD_INPUT_CLASS, 'disabled:opacity-60')} /></Field>
                        </div>
                    </div>
                </details>
                {error && <p role="alert" className="rounded-xl border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-300">{error}</p>}
            </form>
        </Modal>
    );
};

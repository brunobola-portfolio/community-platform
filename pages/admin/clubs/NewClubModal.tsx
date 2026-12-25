import React, { useState } from 'react';
import { useMutation } from 'convex/react';
import { Loader2, Shield } from 'lucide-react';
import { Button, Modal } from '../../../components/ui/UIComponents';
import { Field } from '../components/Field';
import { STD_INPUT_CLASS } from '../constants';
import { api } from '../../../convex/_generated/api';
import { slugify } from '../../../utils/text';
import { useRun, type Notify } from '../tournaments/useRun';
import { MODALITY_SUGGESTIONS } from './clubForm';

interface NewClubModalProps {
    notify: Notify;
    onClose: () => void;
    onCreated: (id: string, name: string) => void;
}

/** Two answers are enough to start; everything else is filled in the club's own page. */
export const NewClubModal: React.FC<NewClubModalProps> = ({ notify, onClose, onCreated }) => {
    const create = useMutation(api.clubs.create);
    const { busy, run } = useRun(notify);
    const [modality, setModality] = useState('');
    // Until someone writes a name, it follows the modality
    const [typedName, setTypedName] = useState<string>();
    const name = typedName ?? (modality.trim() ? `Clube de ${modality.trim()}` : '');

    const submit = async (e: React.FormEvent) => {
        e.preventDefault();
        const slug = slugify(name);
        if (!slug) { notify('Escreva um nome com letras ou números.', 'error'); return; }
        const result = await run(() => create({ name, modality, slug }));
        if (result.ok && result.value) onCreated(result.value, name);
    };

    return (
        <Modal
            isOpen
            onClose={onClose}
            icon={<Shield size={20} />}
            eyebrow="Novo clube"
            title="Que clube vai criar?"
            description="Comece pela modalidade e pelo nome. A página fica escondida até a publicar."
            footer={
                <div className="flex gap-3">
                    <Button variant="ghost" className="flex-1" onClick={onClose} disabled={busy}>Cancelar</Button>
                    <Button type="submit" form="new-club-form" className="flex-1" disabled={busy}>{busy ? <Loader2 size={16} className="animate-spin" /> : 'Criar clube'}</Button>
                </div>
            }
        >
            <form id="new-club-form" onSubmit={e => void submit(e)} className="space-y-6">
                <div>
                    <Field label="Modalidade ou atividade"><input required maxLength={60} value={modality} onChange={e => setModality(e.target.value)} className={STD_INPUT_CLASS} placeholder="Ex: Petanca" /></Field>
                    <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Sugestões">
                        {MODALITY_SUGGESTIONS.map(s => (
                            <button key={s} type="button" aria-pressed={modality === s} onClick={() => setModality(s)} className="min-h-11 rounded-full border border-white/10 bg-black/20 px-4 text-sm text-slate-300 hover:border-white/25 hover:text-white focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand-500 aria-pressed:border-brand-500/60 aria-pressed:bg-brand-500/15 aria-pressed:text-white">{s}</button>
                        ))}
                    </div>
                </div>
                <Field label="Nome do clube" hint="Como as pessoas lhe chamam. Pode mudar depois."><input required maxLength={80} value={name} onChange={e => setTypedName(e.target.value)} className={STD_INPUT_CLASS} placeholder="Ex: Clube de Petanca" /></Field>
            </form>
        </Modal>
    );
};

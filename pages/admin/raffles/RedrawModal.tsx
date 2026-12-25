import React, { useState } from 'react';
import { useMutation } from 'convex/react';
import { Loader2, RotateCcw } from 'lucide-react';
import { Button, Modal } from '../../../components/ui/UIComponents';
import { Field } from '../components/Field';
import { STD_INPUT_CLASS } from '../constants';
import { api } from '../../../convex/_generated/api';
import { MIN_REASON } from '../../../convex/lib/raffles/rules';
import { cn } from '../../../utils/cn';
import { errorText, type Notify } from '../tournaments/useRun';
import type { AdminRaffle } from './types';

interface RedrawModalProps {
    raffle: AdminRaffle;
    prize: AdminRaffle['prizes'][number] & { winningNumber: number };
    options: { includeUnpaid: boolean; allowRepeat: boolean };
    notify: Notify;
    onClose: () => void;
}

const FORM_ID = 'raffle-redraw-form';

/** The only way to replace a result: in writing, and the old number never comes back to this prize. */
export const RedrawModal: React.FC<RedrawModalProps> = ({ raffle, prize, options, notify, onClose }) => {
    const redraw = useMutation(api.raffleDraws.redraw);
    const [reason, setReason] = useState('');
    const [error, setError] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);

    const submit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (reason.trim().length < MIN_REASON) { setError('Escreva o motivo. Quem comprou números pode perguntar.'); return; }
        setBusy(true);
        try {
            const result = await redraw({ raffleId: raffle._id, prizeId: prize.id, reason, expectedNumber: prize.winningNumber, ...options });
            notify(`${prize.name}: saiu o número ${result.number}.`);
            onClose();
        } catch (err) {
            setError(errorText(err, 'Não foi possível voltar a sortear.'));
            setBusy(false);
        }
    };

    return (
        <Modal
            isOpen
            onClose={onClose}
            icon={<RotateCcw size={20} />}
            eyebrow={prize.name}
            title="Voltar a sortear este prémio?"
            description={`O número ${prize.winningNumber} perde este prémio e não volta a entrar nele. A página pública mostra que houve um novo sorteio.`}
            size="md"
            footer={
                <div className="flex justify-end gap-3">
                    <Button type="button" variant="ghost" onClick={onClose} disabled={busy}>Cancelar</Button>
                    <Button type="submit" form={FORM_ID} disabled={busy} className="border-red-500/50 bg-red-600 hover:bg-red-500">{busy ? <Loader2 size={16} className="animate-spin" /> : 'Voltar a sortear'}</Button>
                </div>
            }
        >
            <form id={FORM_ID} noValidate onSubmit={e => void submit(e)} className="space-y-4">
                <Field label="Motivo" hint="Fica registado com a data e o número anterior. Não aparece no site."><textarea required maxLength={300} value={reason} onChange={e => { setReason(e.target.value); setError(null); }} placeholder="Ex.: o vencedor prescindiu do prémio" className={cn(STD_INPUT_CLASS, 'h-24 text-base')} /></Field>
                {error && <p role="alert" className="rounded-xl border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-300">{error}</p>}
            </form>
        </Modal>
    );
};

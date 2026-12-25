import React, { useEffect, useState } from 'react';
import { useAction, useQuery } from 'convex/react';
import { ConvexError } from 'convex/values';
import { UserPlus } from 'lucide-react';
import { Button, Modal } from '../../../components/ui/UIComponents';
import { Field } from '../components/Field';
import { STD_INPUT_CLASS } from '../constants';
import { AccessPicker } from './AccessPicker';
import { CredentialsCard } from './CredentialsCard';
import { accessArgsFor, optionFor, type AccessSelection } from './accessKinds';
import { api } from '../../../convex/_generated/api';
import type { ToastState } from '../types';

interface GrantAccessModalProps {
    isOpen: boolean;
    onClose: () => void;
    siteName: string;
    notify: (message: string, type?: ToastState['type']) => void;
}

const FORM_ID = 'grant-access-form';
const START: AccessSelection = { kind: 'direcao', clubIds: null };

export const GrantAccessModal: React.FC<GrantAccessModalProps> = ({ isOpen, onClose, siteName, notify }) => {
    const grant = useAction(api.access.grant);
    const clubs = useQuery(api.access.clubOptions, isOpen ? {} : 'skip');
    const [email, setEmail] = useState('');
    const [name, setName] = useState('');
    const [access, setAccess] = useState<AccessSelection>(START);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [password, setPassword] = useState<string | null>(null);

    // The temporary password must not survive a closed dialog
    useEffect(() => {
        if (isOpen) return;
        setEmail(''); setName(''); setAccess(START); setError(''); setPassword(null);
    }, [isOpen]);

    const submit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (busy) return;
        setBusy(true); setError('');
        try {
            const res = await grant({ email, name: name.trim() || undefined, ...accessArgsFor(access) });
            if (res.status === 'created') { setPassword(res.password); return; }
            const label = optionFor(access.kind).title;
            if (res.status === 'updated') notify(`Esta pessoa já tinha conta. O acesso passou a «${label}» e a palavra-passe é a mesma.`);
            else notify(`Esta pessoa já tem o acesso «${label}».`, 'info');
            onClose();
        } catch (err) {
            setError(err instanceof ConvexError ? String(err.data) : 'Não foi possível dar acesso. Tente de novo.');
        } finally {
            setBusy(false);
        }
    };

    const incomplete = !email.trim() || access.clubIds?.length === 0;
    return (
        <Modal
            isOpen={isOpen}
            onClose={onClose}
            icon={<UserPlus size={20} />}
            eyebrow="Acessos"
            title={password ? 'Acesso criado' : 'Dar acesso'}
            description={password
                ? `Envie estes dados a ${name.trim() || email.trim()}. Ao entrar, a pessoa escolhe uma palavra-passe só sua.`
                : 'Escreva o email e escolha o que a pessoa faz. O site cria uma palavra-passe temporária.'}
            size="lg"
            footer={password ? (
                <Button type="button" className="w-full" onClick={onClose}>Concluído</Button>
            ) : (
                <div className="flex gap-3">
                    <Button type="button" variant="ghost" className="flex-1" onClick={onClose}>Cancelar</Button>
                    <Button type="submit" form={FORM_ID} className="flex-1" disabled={busy || incomplete}>
                        {busy ? 'A criar…' : 'Dar acesso'}
                    </Button>
                </div>
            )}
        >
            {password ? (
                <CredentialsCard email={email.trim().toLowerCase()} password={password} name={name} siteName={siteName} kind={access.kind} />
            ) : (
                <form id={FORM_ID} onSubmit={submit} className="space-y-5">
                    {error && <p role="alert" className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300">{error}</p>}
                    <div className="grid gap-4 sm:grid-cols-2">
                        <Field label="Email"><input type="email" inputMode="email" autoCapitalize="none" autoComplete="off" required value={email} onChange={e => setEmail(e.target.value)} className={STD_INPUT_CLASS} placeholder="nome@exemplo.pt" /></Field>
                        <Field label="Nome (opcional)"><input value={name} maxLength={80} autoComplete="off" onChange={e => setName(e.target.value)} className={STD_INPUT_CLASS} /></Field>
                    </div>
                    <AccessPicker value={access} onChange={setAccess} clubs={clubs} />
                </form>
            )}
        </Modal>
    );
};

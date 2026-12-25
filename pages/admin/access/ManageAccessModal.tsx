import React, { useState } from 'react';
import { useAction, useMutation, useQuery } from 'convex/react';
import { ConvexError } from 'convex/values';
import { KeyRound, UserCog } from 'lucide-react';
import { Button, Modal } from '../../../components/ui/UIComponents';
import { Field } from '../components/Field';
import { STD_INPUT_CLASS } from '../constants';
import { AccessPicker } from './AccessPicker';
import { CredentialsCard } from './CredentialsCard';
import { accessArgsFor, kindOf, optionFor, type AccessRow, type AccessSelection } from './accessKinds';
import { entryState } from '../../../utils/accessView';
import { sameAccess } from '../../../convex/lib/accessRules';
import { api } from '../../../convex/_generated/api';
import type { ToastState } from '../types';

interface ManageAccessModalProps {
    /** Mount with `key={row.id}`: the form starts from this row and is not reset by live updates. */
    row: AccessRow;
    onClose: () => void;
    siteName: string;
    notify: (message: string, type?: ToastState['type']) => void;
}

const FORM_ID = 'manage-access-form';
const failure = (err: unknown, fallback: string) => (err instanceof ConvexError ? String(err.data) : fallback);

interface ResetSectionProps { busy: boolean; resetting: boolean; onReset: () => void; }

const ResetSection: React.FC<ResetSectionProps> = ({ busy, resetting, onReset }) => (
    <div className="flex flex-col gap-3 rounded-2xl border border-white/10 bg-black/20 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
            <p className="flex items-center gap-2 text-sm font-semibold text-white"><KeyRound size={16} className="text-slate-400" aria-hidden="true" /> Esqueceu-se da palavra-passe?</p>
            <p className="mt-1 text-xs text-slate-400">Cria uma temporária e termina as sessões abertas desta conta.</p>
        </div>
        <Button type="button" variant="outline" disabled={busy} onClick={onReset} className="shrink-0">
            {resetting ? 'A gerar…' : 'Nova palavra-passe'}
        </Button>
    </div>
);

/** Name, kind of access and password reset for one account. */
export const ManageAccessModal: React.FC<ManageAccessModalProps> = ({ row, onClose, siteName, notify }) => {
    const setRole = useMutation(api.access.setRole);
    const rename = useMutation(api.access.rename);
    const resetPassword = useAction(api.access.resetPassword);
    const clubs = useQuery(api.access.clubOptions);
    const [name, setName] = useState(row.name);
    const [access, setAccess] = useState<AccessSelection>({ kind: kindOf(row), clubIds: row.clubIds });
    const [busy, setBusy] = useState<'save' | 'reset' | null>(null);
    const [error, setError] = useState('');
    const [password, setPassword] = useState<string | null>(null);

    // A club deleted since then can be neither shown nor kept
    const clubIds = access.clubIds && clubs ? access.clubIds.filter(id => clubs.some(c => c.id === id)) : access.clubIds;
    const selection: AccessSelection = { ...access, clubIds };
    const args = accessArgsFor(selection);
    const accessChanged = !sameAccess({ role: row.role, profile: row.profile ?? undefined, clubIds: row.clubIds ?? undefined }, args);
    const nameChanged = name.trim() !== row.name;
    const person = row.name || row.email;

    const save = async (e: React.FormEvent) => {
        e.preventDefault();
        if (busy || !(accessChanged || nameChanged)) return;
        setBusy('save'); setError('');
        try {
            // Access first: it is the one that can be refused, and then nothing was half saved
            if (accessChanged && !row.isSelf) await setRole({ userId: row.id, ...args });
            if (nameChanged) await rename({ userId: row.id, name });
            notify(accessChanged ? `${person} passou a ter o acesso «${optionFor(selection.kind).title}».` : 'Nome guardado.');
            onClose();
        } catch (err) {
            setError(failure(err, 'Não foi possível guardar. Tente de novo.'));
        } finally {
            setBusy(null);
        }
    };

    const reset = async () => {
        setBusy('reset'); setError('');
        try {
            setPassword((await resetPassword({ userId: row.id })).password);
        } catch (err) {
            setError(failure(err, 'Não foi possível gerar uma nova palavra-passe.'));
        } finally {
            setBusy(null);
        }
    };

    return (
        <Modal
            isOpen
            onClose={onClose}
            icon={<UserCog size={20} />}
            eyebrow={optionFor(kindOf(row)).title}
            title={person}
            description={password ? 'Nova palavra-passe criada. As sessões abertas desta conta terminaram.' : `${row.name ? `${row.email} · ` : ''}Último acesso: ${entryState(row).text.toLowerCase()}`}
            size="lg"
            footer={password ? (
                <Button type="button" className="w-full" onClick={onClose}>Concluído</Button>
            ) : (
                <div className="flex gap-3">
                    <Button type="button" variant="ghost" className="flex-1" onClick={onClose}>Fechar</Button>
                    <Button type="submit" form={FORM_ID} className="flex-1" disabled={busy !== null || !(accessChanged || nameChanged) || clubIds?.length === 0}>
                        {busy === 'save' ? 'A guardar…' : 'Guardar'}
                    </Button>
                </div>
            )}
        >
            {password ? (
                <CredentialsCard email={row.email} password={password} name={row.name} siteName={siteName} kind={kindOf(row)} reset />
            ) : (
                <div className="space-y-5">
                    {error && <p role="alert" className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300">{error}</p>}
                    <form id={FORM_ID} onSubmit={save} className="space-y-5">
                        <Field label="Nome" hint="Aparece na saudação e no cartão de sócio."><input value={name} maxLength={80} autoComplete="off" onChange={e => setName(e.target.value)} className={STD_INPUT_CLASS} /></Field>
                        {row.isSelf
                            ? <p className="rounded-xl bg-white/5 px-3.5 py-3 text-xs leading-relaxed text-slate-300">É a sua conta. Só outro administrador pode mudar o seu acesso; a palavra-passe muda-a em «Alterar palavra-passe», no fundo do menu.</p>
                            : <AccessPicker value={selection} onChange={setAccess} clubs={clubs} />}
                    </form>
                    {!row.isSelf && <ResetSection busy={busy !== null} resetting={busy === 'reset'} onReset={() => void reset()} />}
                </div>
            )}
        </Modal>
    );
};

import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthActions } from '@convex-dev/auth/react';
import { KeyRound, Loader2 } from 'lucide-react';
import { Button } from '../ui/UIComponents';
import { useChangePassword } from '../../hooks/useChangePassword';
import { PasswordFields } from './PasswordFields';

interface FirstPasswordScreenProps {
    name: string | null;
    email: string | null;
}

const FORM_ID = 'first-password-form';

/**
 * First entry with a temporary password: the backoffice stays closed on the
 * server until it is replaced. Once saved, the account changes and the route
 * that rendered this screen opens the backoffice by itself.
 */
export const FirstPasswordScreen: React.FC<FirstPasswordScreenProps> = ({ name, email }) => {
    const { signOut } = useAuthActions();
    const navigate = useNavigate();
    const state = useChangePassword(true);
    const waiting = state.busy || state.done;
    const leave = async () => { await signOut(); navigate('/', { replace: true }); };

    return (
        <main className="dark flex min-h-dvh items-center justify-center bg-dark-bg p-4 font-sans text-slate-200">
            <div className="w-full max-w-md rounded-3xl border border-white/10 bg-dark-surface p-6 shadow-2xl sm:p-8">
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-500/15 text-brand-400 ring-1 ring-brand-500/25">
                    <KeyRound size={22} aria-hidden="true" />
                </span>
                <h1 className="mt-5 font-serif text-2xl font-semibold text-white">{name ? `Olá, ${name.split(' ')[0]}. ` : ''}Escolha a sua palavra-passe</h1>
                <p className="mb-6 mt-2 text-sm leading-relaxed text-slate-400">
                    A que recebeu era temporária. Escolha uma só sua e o backoffice abre logo a seguir.
                </p>
                <PasswordFields formId={FORM_ID} state={state} temporary email={email ?? undefined} />
                <Button type="submit" form={FORM_ID} className="mt-4 h-12 w-full text-base" disabled={waiting || !state.ready}>
                    {waiting ? <><Loader2 size={18} className="animate-spin" aria-hidden="true" /> A abrir…</> : 'Guardar e entrar'}
                </Button>
                <Button type="button" variant="ghost" className="mt-2 w-full" disabled={waiting} onClick={() => void leave()}>Sair</Button>
            </div>
        </main>
    );
};

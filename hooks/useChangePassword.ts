import { useCallback, useState } from 'react';
import { useAction } from 'convex/react';
import { ConvexError } from 'convex/values';
import { api } from '../convex/_generated/api';
import { passwordProblem } from '../convex/lib/accessRules';

/**
 * State of a password change. `temporary` leaves out the current password:
 * the person has just signed in with it, and the server checks that.
 */
export function useChangePassword(temporary: boolean) {
    const change = useAction(api.access.changeOwnPassword);
    const [current, setCurrent] = useState('');
    const [next, setNext] = useState('');
    const [confirm, setConfirm] = useState('');
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);
    const [done, setDone] = useState(false);

    const reset = useCallback(() => {
        setCurrent(''); setNext(''); setConfirm(''); setError(''); setDone(false);
    }, []);

    const submit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (busy) return;
        const problem = passwordProblem(next);
        if (problem) { setError(problem); return; }
        if (next !== confirm) { setError('As duas palavras-passe não são iguais. Escreva-as de novo.'); return; }
        setBusy(true); setError('');
        try {
            await change({ next, ...(temporary ? {} : { current }) });
            setDone(true);
        } catch (err) {
            setError(err instanceof ConvexError ? String(err.data) : 'Não foi possível guardar a palavra-passe. Tente de novo.');
        } finally {
            setBusy(false);
        }
    };

    return {
        current, setCurrent, next, setNext, confirm, setConfirm,
        error, busy, done, submit, reset,
        ready: Boolean(next && confirm && (temporary || current)),
    };
}

export type ChangePasswordState = ReturnType<typeof useChangePassword>;

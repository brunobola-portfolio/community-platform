import { useCallback, useState } from 'react';
import { ConvexError } from 'convex/values';
import { describeActionError } from '../errors';

export type Notify = (message: string, type?: 'success' | 'error' | 'info') => void;

/** The message a tournament mutation refused with, already written for people. */
export function errorText(error: unknown, fallback: string): string {
    if (error instanceof ConvexError && typeof error.data === 'string') return error.data;
    return describeActionError(error instanceof Error ? error.message : String(error), fallback);
}

/**
 * Runs one backoffice action at a time: disables the buttons while it runs,
 * says what happened in the toast and never lets a refusal pass silently.
 */
export function useRun(notify: Notify) {
    const [busy, setBusy] = useState(false);
    const run = useCallback(async <T,>(work: () => Promise<T>, done?: string | ((result: T) => string)): Promise<{ ok: boolean; value?: T }> => {
        setBusy(true);
        try {
            const result = await work();
            const message = typeof done === 'function' ? done(result) : done;
            if (message) notify(message);
            return { ok: true, value: result };
        } catch (error) {
            notify(errorText(error, 'Não foi possível concluir a operação.'), 'error');
            return { ok: false };
        } finally {
            setBusy(false);
        }
    }, [notify]);
    return { busy, run };
}

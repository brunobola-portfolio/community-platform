import React from 'react';
import { KeyRound } from 'lucide-react';
import { Button } from '../ui/UIComponents';

interface TemporaryPasswordNoticeProps {
    show: boolean;
    onChange: () => void;
}

/** Member area reminder: whoever has the message with the temporary password can still sign in. */
export const TemporaryPasswordNotice: React.FC<TemporaryPasswordNoticeProps> = ({ show, onChange }) => {
    if (!show) return null;
    return (
        <section aria-label="Palavra-passe temporária" className="mb-8 flex flex-col gap-4 rounded-2xl border border-amber-500/40 bg-amber-500/10 p-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
                <KeyRound size={20} className="mt-0.5 shrink-0 text-amber-700 dark:text-amber-300" aria-hidden="true" />
                <div>
                    <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Ainda usa a palavra-passe temporária</h2>
                    <p className="mt-1 text-sm text-slate-700 dark:text-slate-300">Escolha uma só sua. Demora menos de um minuto.</p>
                </div>
            </div>
            <Button onClick={onChange} className="shrink-0">Escolher a minha</Button>
        </section>
    );
};

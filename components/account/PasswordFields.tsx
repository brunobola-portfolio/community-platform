import React, { useId, useState } from 'react';
import { Check, Circle, Eye, EyeOff } from 'lucide-react';
import { Input } from '../ui/UIComponents';
import { cn } from '../../utils/cn';
import { passwordChecks } from '../../convex/lib/accessRules';
import type { ChangePasswordState } from '../../hooks/useChangePassword';

interface PasswordFieldsProps {
    formId: string;
    state: ChangePasswordState;
    /** Without the current password: the person has just entered with a temporary one. */
    temporary: boolean;
    /** Tells the phone's password manager which account to save the new password for. */
    email?: string;
}

const LABEL = 'mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300';

const PasswordInput: React.FC<{ label: string; value: string; onChange: (value: string) => void; visible: boolean; autoComplete: string; describedBy?: string }> = ({ label, value, onChange, visible, autoComplete, describedBy }) => {
    const id = useId();
    return (
        <div>
            <label htmlFor={id} className={LABEL}>{label}</label>
            <Input
                id={id}
                type={visible ? 'text' : 'password'}
                autoComplete={autoComplete}
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                aria-describedby={describedBy}
                value={value}
                onChange={e => onChange(e.target.value)}
                className="text-base"
                required
            />
        </div>
    );
};

/** The fields of a password change, with the rules ticked off as the person types. */
export const PasswordFields: React.FC<PasswordFieldsProps> = ({ formId, state, temporary, email }) => {
    const [visible, setVisible] = useState(false);
    const rulesId = useId();
    return (
        <form id={formId} onSubmit={state.submit} className="space-y-4">
            {state.error && <p role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-700 dark:text-red-300">{state.error}</p>}
            {email && <input type="text" name="username" autoComplete="username" value={email} readOnly tabIndex={-1} aria-hidden="true" className="sr-only" />}
            {!temporary && <PasswordInput label="Palavra-passe atual" value={state.current} onChange={state.setCurrent} visible={visible} autoComplete="current-password" />}
            <PasswordInput label="Nova palavra-passe" value={state.next} onChange={state.setNext} visible={visible} autoComplete="new-password" describedBy={rulesId} />
            <ul id={rulesId} className="space-y-1 text-xs">
                {passwordChecks(state.next).map(rule => (
                    <li key={rule.label} className={cn('flex items-center gap-2', rule.ok ? 'text-emerald-700 dark:text-emerald-300' : 'text-slate-600 dark:text-slate-400')}>
                        {rule.ok ? <Check size={14} aria-hidden="true" /> : <Circle size={14} aria-hidden="true" className="opacity-40" />}
                        {rule.label}{rule.ok && <span className="sr-only"> (cumprido)</span>}
                    </li>
                ))}
            </ul>
            <PasswordInput label="Confirmar nova palavra-passe" value={state.confirm} onChange={state.setConfirm} visible={visible} autoComplete="new-password" />
            <button
                type="button"
                onClick={() => setVisible(v => !v)}
                className="inline-flex min-h-11 items-center gap-2 rounded-lg px-1 text-xs font-semibold text-slate-600 hover:text-slate-900 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand-500 dark:text-slate-400 dark:hover:text-white"
            >
                {visible ? <EyeOff size={14} aria-hidden="true" /> : <Eye size={14} aria-hidden="true" />} {visible ? 'Ocultar' : 'Mostrar'} palavras-passe
            </button>
        </form>
    );
};

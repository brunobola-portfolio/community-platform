import React, { Fragment, useId } from 'react';
import { Check, Eye } from 'lucide-react';
import { cn } from '../../../utils/cn';
import { ClubLimit } from './ClubLimit';
import { ACCESS_OPTIONS, canLimitToClubs, whatTheySee, type AccessSelection, type ClubOption } from './accessKinds';

interface AccessPickerProps {
    value: AccessSelection;
    onChange: (value: AccessSelection) => void;
    clubs: ClubOption[] | undefined;
}

/** Kind of access as large cards: a name and a sentence, never a list of permissions. */
export const AccessPicker: React.FC<AccessPickerProps> = ({ value, onChange, clubs }) => {
    const group = useId();
    return (
        <fieldset>
            <legend className="mb-2 text-xs font-bold uppercase tracking-widest text-slate-400">O que esta pessoa faz</legend>
            <div className="grid gap-2 sm:grid-cols-2">
                {ACCESS_OPTIONS.map(option => {
                    const active = option.kind === value.kind;
                    return (
                        <Fragment key={option.kind}>
                            <label
                                className={cn(
                                    'relative flex min-h-11 cursor-pointer gap-3 rounded-2xl border p-3.5 transition-colors has-focus-visible:ring-2 has-focus-visible:ring-brand-500',
                                    active ? 'border-brand-500 bg-brand-500/10' : 'border-white/10 bg-black/20 hover:border-white/25',
                                )}
                            >
                                <input
                                    type="radio"
                                    name={group}
                                    value={option.kind}
                                    checked={active}
                                    onChange={() => onChange({ kind: option.kind, clubIds: canLimitToClubs(option.kind) ? value.clubIds : null })}
                                    className="sr-only"
                                />
                                <option.icon size={20} aria-hidden="true" className={cn('mt-0.5 shrink-0', active ? 'text-brand-400' : 'text-slate-400')} />
                                <span className="min-w-0 pr-5">
                                    <span className="block text-sm font-semibold text-white">{option.title}</span>
                                    <span className="mt-0.5 block text-xs leading-relaxed text-slate-400">{option.text}</span>
                                </span>
                                {active && <Check size={16} aria-hidden="true" className="absolute right-3 top-3.5 text-brand-400" />}
                            </label>
                            {/* Right under its card: below the whole list it was off a phone's screen */}
                            {active && canLimitToClubs(option.kind) && (
                                <ClubLimit clubs={clubs} selected={value.clubIds} onChange={clubIds => onChange({ ...value, clubIds })} />
                            )}
                        </Fragment>
                    );
                })}
            </div>
            <p aria-live="polite" className="mt-3 flex items-start gap-2 rounded-xl bg-white/5 px-3.5 py-3 text-xs leading-relaxed text-slate-300">
                <Eye size={14} aria-hidden="true" className="mt-0.5 shrink-0 text-brand-400" />
                <span>
                    {whatTheySee(value.kind)}
                    {canLimitToClubs(value.kind) && value.clubIds !== null && ' Nos eventos, só os dos clubes escolhidos.'}
                </span>
            </p>
        </fieldset>
    );
};

import React from 'react';
import { Check } from 'lucide-react';
import { variantsOf } from '../../../convex/lib/tournament/rules';
import { cn } from '../../../utils/cn';

interface VariantPickerProps {
    preset: string;
    onPick: (id: string) => void;
    disabled?: boolean;
}

/** The ways of running a day of the same game; picking one fills in every rule. */
export const VariantPicker: React.FC<VariantPickerProps> = ({ preset, onPick, disabled }) => {
    const variants = variantsOf(preset);
    if (!variants.length) return null;
    return (
        <div role="radiogroup" aria-label="Como se joga" className="grid gap-3 sm:grid-cols-2">
            {variants.map((v, i) => {
                const active = v.id === preset;
                return (
                    <button
                        key={v.id}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        disabled={disabled}
                        onClick={() => onPick(v.id)}
                        className={cn(
                            'relative rounded-2xl border p-4 pr-10 text-left transition focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand-500 disabled:cursor-not-allowed disabled:opacity-60',
                            active ? 'border-brand-500 bg-brand-500/10' : 'border-white/10 bg-white/[0.02] hover:border-white/25',
                        )}
                    >
                        {active && <Check size={16} className="absolute right-3 top-4 text-brand-400" aria-hidden="true" />}
                        <span className="flex flex-wrap items-center gap-2 font-semibold text-white">
                            {v.variant}
                            {i === 0 && <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-semibold text-emerald-300">Recomendado</span>}
                        </span>
                        <span className="mt-1 block text-xs leading-relaxed text-slate-400">{v.hint}</span>
                    </button>
                );
            })}
        </div>
    );
};

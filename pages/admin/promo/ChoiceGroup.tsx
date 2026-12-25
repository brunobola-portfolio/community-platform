import React from 'react';
import { cn } from '../../../utils/cn';

export interface Choice<T extends string> {
    id: T;
    label: string;
    hint?: string;
    disabled?: boolean;
}

interface ChoiceGroupProps<T extends string> {
    name: string;
    legend: string;
    hideLegend?: boolean;
    options: Choice<T>[];
    value: T;
    onChange: (value: T) => void;
    /** Equal columns instead of a wrapping row, for a short fixed set. */
    grid?: boolean;
}

/** Real radio buttons drawn as chips: one Tab stop, arrows to move, and the choice is announced. */
export function ChoiceGroup<T extends string>({ name, legend, hideLegend, options, value, onChange, grid = false }: ChoiceGroupProps<T>) {
    return (
        <fieldset className="min-w-0">
            <legend className={hideLegend ? 'sr-only' : 'mb-2 text-sm font-semibold text-white'}>{legend}</legend>
            <div className={grid ? 'grid grid-cols-2 gap-2 sm:grid-cols-4' : 'flex flex-wrap gap-2'}>
                {options.map(option => (
                    <label
                        key={option.id}
                        className={cn(
                            'flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border py-2 transition-colors has-focus-visible:ring-2 has-focus-visible:ring-brand-400',
                            grid ? 'px-2.5' : 'px-3.5',
                            value === option.id ? 'border-brand-400 bg-brand-500/20 text-white' : 'border-white/10 bg-white/5 text-slate-300 hover:border-white/25 hover:text-white',
                            option.disabled && 'cursor-not-allowed opacity-45',
                        )}
                    >
                        <input type="radio" name={name} value={option.id} checked={value === option.id} disabled={option.disabled} onChange={() => onChange(option.id)} className="sr-only" />
                        <span>
                            <span className="block text-sm font-medium leading-tight">{option.label}</span>
                            {option.hint && <span className="block whitespace-nowrap text-xs text-slate-400">{option.hint}</span>}
                        </span>
                    </label>
                ))}
            </div>
        </fieldset>
    );
}

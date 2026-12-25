import React from 'react';
import { findPreset } from '../../../convex/lib/tournament/rules';
import { cn } from '../../../utils/cn';

interface TeamSizePickerProps {
    preset: string;
    value: number;
    onChange: (size: number) => void;
    disabled?: boolean;
}

/** Individual, dupletes or tripletes in one tap, for games that have usual team sizes. */
export const TeamSizePicker: React.FC<TeamSizePickerProps> = ({ preset, value, onChange, disabled }) => {
    const { teamSizes, teamSizeNote } = findPreset(preset);
    if (!teamSizes) return null;
    return (
        <div>
            <div role="radiogroup" aria-label="Jogadores por equipa" className="grid grid-cols-3 gap-1 rounded-xl border border-white/10 bg-black/20 p-1">
                {teamSizes.map(({ size, label }) => (
                    <button
                        key={size}
                        type="button"
                        role="radio"
                        aria-checked={value === size}
                        disabled={disabled}
                        onClick={() => onChange(size)}
                        className={cn('min-h-11 rounded-lg px-2 text-sm font-semibold transition focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand-500 disabled:opacity-60', value === size ? 'bg-brand-600 text-white' : 'text-slate-300 hover:bg-white/5')}
                    >
                        {label}
                    </button>
                ))}
            </div>
            {teamSizeNote && <p className="mt-1 text-xs text-slate-400">{teamSizeNote}</p>}
        </div>
    );
};

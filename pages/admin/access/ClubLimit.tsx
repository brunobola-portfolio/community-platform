import React, { useId } from 'react';
import { Check } from 'lucide-react';
import { cn } from '../../../utils/cn';
import type { Id } from '../../../convex/_generated/dataModel';
import type { ClubOption } from './accessKinds';

interface ClubLimitProps {
    clubs: ClubOption[] | undefined;
    /** null = every club. */
    selected: Id<'clubs'>[] | null;
    onChange: (selected: Id<'clubs'>[] | null) => void;
}

const CHIP = 'relative inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border px-3.5 text-sm font-medium transition-colors has-focus-visible:ring-2 has-focus-visible:ring-brand-500';
const chipTone = (active: boolean) => (active ? 'border-brand-500 bg-brand-500/15 text-white' : 'border-white/10 bg-black/20 text-slate-300 hover:border-white/25');

/** Optional second step for whoever runs a single club. Hidden while there are no clubs to choose. */
export const ClubLimit: React.FC<ClubLimitProps> = ({ clubs, selected, onChange }) => {
    const group = useId();
    // Someone already limited must still be able to be given everything, even with no clubs left
    if (!clubs || (!clubs.length && selected === null)) return null;
    const toggle = (id: Id<'clubs'>) => {
        const current = selected ?? [];
        onChange(current.includes(id) ? current.filter(c => c !== id) : [...current, id]);
    };

    return (
        <div className="rounded-2xl border border-white/10 bg-black/20 p-3.5 sm:col-span-2">
            <div role="radiogroup" aria-label="Clubes que gere" className="flex flex-wrap gap-2">
                {[{ label: 'Todos os eventos', all: true }, { label: 'Só alguns clubes', all: false }].map(({ label, all }) => {
                    const active = (selected === null) === all;
                    return (
                        <label key={label} className={cn(CHIP, chipTone(active))}>
                            <input type="radio" name={group} checked={active} onChange={() => onChange(all ? null : clubs.length === 1 ? [clubs[0].id] : [])} className="sr-only" />
                            {label}
                        </label>
                    );
                })}
            </div>
            {selected !== null && (
                <div role="group" aria-label="Escolha os clubes" className="mt-3 flex flex-wrap gap-2 border-t border-white/10 pt-3">
                    {clubs.map(club => {
                        const active = selected.includes(club.id);
                        return (
                            <label key={club.id} className={cn(CHIP, chipTone(active))}>
                                <input type="checkbox" checked={active} onChange={() => toggle(club.id)} className="sr-only" />
                                <span aria-hidden="true" className={cn('flex h-4 w-4 items-center justify-center rounded border', active ? 'border-brand-400 bg-brand-600 text-white' : 'border-white/30')}>
                                    {active && <Check size={12} />}
                                </span>
                                {club.name}
                            </label>
                        );
                    })}
                    {!selected.length && <p className="w-full text-xs text-amber-300">Escolha pelo menos um clube.</p>}
                </div>
            )}
        </div>
    );
};

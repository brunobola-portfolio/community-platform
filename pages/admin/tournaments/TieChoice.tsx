import React from 'react';
import { AlertTriangle, Check, Dices } from 'lucide-react';
import { Button } from '../../../components/ui/UIComponents';
import type { CutoffTie } from '../../../convex/lib/tournament/qualify';
import { shuffle } from '../../../convex/lib/tournament/schedule';
import { cn } from '../../../utils/cn';

interface TieChoiceProps {
    ties: CutoffTie[];
    /** Ids of the teams chosen, over all the ties. */
    picks: string[];
    disabled: boolean;
    onChange: (picks: string[]) => void;
}

/**
 * Teams nothing separates across the last place: the board says who goes
 * through, after a deciding match, a throw of the jack or a draw of lots.
 */
export const TieChoice: React.FC<TieChoiceProps> = ({ ties, picks, disabled, onChange }) => {
    const toggle = (tie: CutoffTie, id: string) => {
        if (picks.includes(id)) return onChange(picks.filter(p => p !== id));
        const mine = picks.filter(p => tie.teams.some(t => t.teamId === p));
        // One too many: the first one chosen gives way, so changing your mind takes one press
        const dropped = mine.length >= tie.places ? mine[0] : undefined;
        onChange([...picks.filter(p => p !== dropped), id]);
    };
    const drawLots = (tie: CutoffTie) => onChange([
        ...picks.filter(p => !tie.teams.some(t => t.teamId === p)),
        ...shuffle(tie.teams.map(t => t.teamId), Math.random).slice(0, tie.places),
    ]);

    return (
        <>
            {ties.map(tie => (
                <fieldset key={tie.group ?? 'geral'} disabled={disabled} className="space-y-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4">
                    <legend className="sr-only">Quem passa{tie.group ? ` no Grupo ${tie.group}` : ''}</legend>
                    <p role="status" className="flex items-start gap-2 text-sm text-amber-100">
                        <AlertTriangle size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
                        <span>{tie.group ? `Grupo ${tie.group}: empate` : 'Empate'} absoluto na última vaga. {tie.places === 1 ? 'Passa 1 destas equipas' : `Passam ${tie.places} destas equipas`}: escolha ou tire à sorte.</span>
                    </p>
                    <div className="flex flex-wrap gap-2">
                        {tie.teams.map(team => {
                            const chosen = picks.includes(team.teamId);
                            return (
                                <button key={team.teamId} type="button" aria-pressed={chosen} onClick={() => toggle(tie, team.teamId)} className={cn('inline-flex min-h-11 items-center gap-2 rounded-xl border px-4 text-left text-sm font-medium transition focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand-500', chosen ? 'border-brand-500 bg-brand-500/20 text-white' : 'border-white/15 text-slate-200 hover:border-white/30')}>
                                    {chosen && <Check size={16} className="shrink-0" aria-hidden="true" />} {team.name}
                                </button>
                            );
                        })}
                        <Button type="button" size="sm" variant="ghost" className="min-h-11" onClick={() => drawLots(tie)}><Dices size={16} /> Tirar à sorte</Button>
                    </div>
                </fieldset>
            ))}
        </>
    );
};

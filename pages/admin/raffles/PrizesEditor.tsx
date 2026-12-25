import React from 'react';
import { ArrowUp, Plus, X } from 'lucide-react';
import { Button } from '../../../components/ui/UIComponents';
import { LABEL_CLASS, STD_INPUT_CLASS } from '../constants';
import { MAX_PRIZES } from '../../../convex/lib/raffles/rules';

export interface PrizeDraft {
    id?: string;
    name: string;
    /** Already drawn: the server refuses to touch it, so the form does not offer to. */
    locked: boolean;
}

interface PrizesEditorProps {
    prizes: PrizeDraft[];
    onChange: (prizes: PrizeDraft[]) => void;
}

const inputId = (i: number) => `raffle-prize-${i}`;

export const PrizesEditor: React.FC<PrizesEditorProps> = ({ prizes, onChange }) => {
    const add = () => {
        onChange([...prizes, { name: '', locked: false }]);
        requestAnimationFrame(() => document.getElementById(inputId(prizes.length))?.focus());
    };
    const moveUp = (i: number) => {
        const next = [...prizes];
        [next[i - 1], next[i]] = [next[i], next[i - 1]];
        onChange(next);
    };

    return (
        <fieldset>
            <legend className={LABEL_CLASS}>Prémios, do melhor para o último</legend>
            <ul className="space-y-2">
                {prizes.map((p, i) => (
                    <li key={i} className="flex items-center gap-2">
                        <span aria-hidden="true" className="w-7 shrink-0 text-right text-sm tabular-nums text-slate-400">{i + 1}.º</span>
                        <input
                            id={inputId(i)}
                            aria-label={`${i + 1}.º prémio`}
                            value={p.name}
                            maxLength={120}
                            disabled={p.locked}
                            placeholder={i === 0 ? 'Ex.: Presunto' : 'Outro prémio'}
                            onChange={e => onChange(prizes.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))}
                            onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); if (p.name.trim() && prizes.length < MAX_PRIZES) add(); } }}
                            className={`${STD_INPUT_CLASS} disabled:opacity-60`}
                        />
                        {i > 0 && !p.locked && !prizes[i - 1].locked && <button type="button" onClick={() => moveUp(i)} aria-label={`Subir o ${i + 1}.º prémio`} title="Subir" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-slate-400 hover:bg-white/5 hover:text-white focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand-500"><ArrowUp size={16} /></button>}
                        {prizes.length > 1 && !p.locked && <button type="button" onClick={() => onChange(prizes.filter((_, j) => j !== i))} aria-label={`Retirar o ${i + 1}.º prémio`} title="Retirar" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-slate-400 hover:bg-red-500/10 hover:text-red-300 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand-500"><X size={16} /></button>}
                    </li>
                ))}
            </ul>
            {prizes.length < MAX_PRIZES && !prizes.every(p => p.locked) && <Button type="button" size="sm" variant="ghost" className="mt-2 h-11" onClick={add}><Plus size={14} /> Outro prémio</Button>}
        </fieldset>
    );
};

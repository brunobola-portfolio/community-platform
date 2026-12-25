import React from 'react';
import { cn } from '../../../utils/cn';
import type { ChatQuality } from '../../../convex/lib/aiDefaults';
import { qualityOptions, type Provider } from './assistantSetup';

interface QualityOptionsProps {
    provider: Provider;
    selected: ChatQuality | null;
    /** Shown when no option is ticked, so the admin knows what is running. */
    manualModel: string;
    onSelect: (quality: ChatQuality) => void;
}

/** Three choices in plain language instead of a list of model names. */
export const QualityOptions: React.FC<QualityOptionsProps> = ({ provider, selected, manualModel, onSelect }) => (
    <fieldset>
        <legend className="mb-3 text-sm font-semibold text-white">Como deve responder?</legend>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            {qualityOptions(provider).map(option => (
                <label
                    key={option.id}
                    className={cn(
                        'flex cursor-pointer flex-col rounded-xl border p-4 transition-colors has-focus-visible:ring-2 has-focus-visible:ring-brand-500',
                        selected === option.id ? 'border-brand-500/60 bg-brand-500/10' : 'border-white/10 bg-black/20 hover:border-white/25',
                    )}
                >
                    <span className="flex items-center gap-2 text-sm font-semibold text-white">
                        <input type="radio" name="chat-quality" value={option.id} checked={selected === option.id} onChange={() => onSelect(option.id)} className="h-4 w-4 shrink-0 accent-brand-500 outline-hidden" />
                        {option.name}
                    </span>
                    <span className="mt-2 text-xs leading-relaxed text-slate-300">{option.description}</span>
                    <span className="mt-auto pt-3 text-sm text-brand-300">≈ {option.cost} <span className="text-xs text-slate-400">por mil perguntas</span></span>
                    <span className="mt-1 truncate font-mono text-xs text-slate-400" title={option.model}>{option.model}</span>
                </label>
            ))}
        </div>
        <p className="mt-2 text-xs text-slate-400">
            {selected
                ? 'O custo é uma estimativa. O valor real aparece em Utilização e custos, mais abaixo nesta página.'
                : <>Está a usar um modelo escolhido à mão: <span className="font-mono text-slate-300">{manualModel || 'nenhum'}</span>. Continua a funcionar até escolher uma opção e guardar.</>}
        </p>
    </fieldset>
);

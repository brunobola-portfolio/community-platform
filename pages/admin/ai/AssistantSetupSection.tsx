import React from 'react';
import { useQuery } from 'convex/react';
import { CheckCircle2, ExternalLink, KeyRound, Snail } from 'lucide-react';
import { Button } from '../../../components/ui/UIComponents';
import { api } from '../../../convex/_generated/api';
import { cn } from '../../../utils/cn';
import { Field } from '../components/Field';
import { STD_INPUT_CLASS } from '../constants';
import type { AdminAITabProps } from '../types';
import { AdvancedSetup } from './AdvancedSetup';
import { ProviderTestPanel } from './ProviderTestPanel';
import { QualityOptions } from './QualityOptions';
import { chooseProvider, currentModel, onFreeModel, providerOf, qualityOf, qualityOptions, type Provider } from './assistantSetup';

type Form = AdminAITabProps['settingsForm'];

interface AssistantSetupSectionProps {
    form: Form;
    patch: (values: Partial<Form>) => void;
}

const PROVIDERS: Array<{ id: Exclude<Provider, 'custom'>; name: string; description: string }> = [
    { id: 'openrouter', name: 'OpenRouter · recomendado', description: 'Uma só chave para vários modelos. Se um falhar, responde outro.' },
    { id: 'gemini', name: 'Google Gemini', description: 'Usa a chave da Google que está no servidor.' },
];

const FreeModelNotice: React.FC<{ onSwitch: () => void }> = ({ onSwitch }) => (
    <div className="mb-6 flex flex-col gap-4 rounded-xl border border-amber-400/30 bg-amber-400/10 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex gap-3">
            <Snail size={20} aria-hidden="true" className="mt-0.5 shrink-0 text-amber-300" />
            <p className="text-sm text-amber-100">
                O assistente usa um modelo gratuito. Os modelos gratuitos são lentos e muitas vezes não respondem.
                {' '}A opção <strong>Rápido</strong> custa cerca de {qualityOptions('openrouter')[0].cost} por mil perguntas. Nada muda, nem é cobrado, sem guardar.
            </p>
        </div>
        <Button variant="outline" onClick={onSwitch} className="shrink-0 whitespace-nowrap">Escolher Rápido</Button>
    </div>
);

const ProviderChoice: React.FC<{ provider: Provider; onSelect: (provider: Provider) => void }> = ({ provider, onSelect }) => (
    <fieldset>
        <legend className="mb-3 text-sm font-semibold text-white">Quem responde?</legend>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {PROVIDERS.map(option => (
                <label
                    key={option.id}
                    className={cn(
                        'flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition-colors has-focus-visible:ring-2 has-focus-visible:ring-brand-500',
                        provider === option.id ? 'border-brand-500/60 bg-brand-500/10' : 'border-white/10 bg-black/20 hover:border-white/25',
                    )}
                >
                    <input type="radio" name="ai-provider" value={option.id} checked={provider === option.id} onChange={() => onSelect(option.id)} className="mt-0.5 h-4 w-4 shrink-0 accent-brand-500 outline-hidden" />
                    <span>
                        <span className="block text-sm font-semibold text-white">{option.name}</span>
                        <span className="mt-1 block text-xs text-slate-300">{option.description}</span>
                    </span>
                </label>
            ))}
        </div>
        {provider === 'custom' && <p className="mt-2 text-xs text-slate-300">Está a usar um servidor próprio, configurado em Avançado.</p>}
    </fieldset>
);

const OpenRouterKey: React.FC<AssistantSetupSectionProps & { stored: boolean }> = ({ form, patch, stored }) => (
    <div>
        <Field label="Chave do OpenRouter" hint={stored && !form.openrouterApiKey ? 'Já há uma chave guardada. Deixe vazio para a manter.' : 'Cole a chave aqui. Fica guardada no servidor e nunca volta a ser mostrada.'}>
            <input type="password" autoComplete="off" value={form.openrouterApiKey ?? ''} onChange={e => patch({ openrouterApiKey: e.target.value })} className={STD_INPUT_CLASS} placeholder={stored ? '••••••••••••' : 'sk-or-v1-…'} />
        </Field>
        <a href="https://openrouter.ai/settings/keys" target="_blank" rel="noopener noreferrer" className="mt-1 inline-flex min-h-11 items-center gap-1.5 rounded-sm text-xs text-brand-300 hover:text-brand-200 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand-500">
            Criar uma chave em openrouter.ai <ExternalLink size={12} aria-hidden="true" />
        </a>
    </div>
);

const GeminiKey: React.FC<{ available: boolean | undefined }> = ({ available }) => {
    if (available === undefined) return null;
    return available
        ? <p className="flex items-center gap-2 text-sm text-emerald-300"><CheckCircle2 size={16} aria-hidden="true" /> A chave da Google está configurada no servidor.</p>
        : <p className="text-sm text-amber-300">Falta a GEMINI_API_KEY no painel do Convex. Peça-a a quem instalou o site ou escolha o OpenRouter.</p>;
};

/** One key, one choice and a test; everything else is under "Avançado". */
export const AssistantSetupSection: React.FC<AssistantSetupSectionProps> = ({ form, patch }) => {
    const caps = useQuery(api.aiStudioInfo.capabilities);
    const provider = providerOf(form);
    return (
        <section aria-labelledby="assistant-setup-title" className="rounded-2xl border border-white/10 bg-dark-surface p-6">
            <h3 id="assistant-setup-title" className="mb-2 flex items-center gap-2 font-serif text-xl text-white">
                <KeyRound className="text-brand-400" aria-hidden="true" /> Ligação à IA
            </h3>
            <p className="mb-6 text-sm text-slate-400">Cole uma chave, escolha uma opção e carregue em Testar.</p>
            {onFreeModel(form) && <FreeModelNotice onSwitch={() => patch({ chatQuality: 'fast' })} />}
            <div className="space-y-6">
                <ProviderChoice provider={provider} onSelect={next => patch(chooseProvider(form, next))} />
                {provider === 'openrouter' && <OpenRouterKey form={form} patch={patch} stored={Boolean(form.hasOpenrouterApiKey || caps?.openrouter)} />}
                {provider === 'gemini' && <GeminiKey available={caps?.gemini} />}
                {provider !== 'custom' && <QualityOptions provider={provider} selected={qualityOf(form)} manualModel={currentModel(form)} onSelect={chatQuality => patch({ chatQuality })} />}
                <ProviderTestPanel form={form} />
                <AdvancedSetup form={form} patch={patch} />
            </div>
        </section>
    );
};

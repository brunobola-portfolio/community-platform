import React from 'react';
import { AdminSelect } from '../components/AdminSelect';
import { Field } from '../components/Field';
import { ModelPicker } from '../components/ModelPicker';
import { STD_INPUT_CLASS } from '../constants';
import { useData } from '../../../context/DataContext';
import { GEMINI_CHAT_MODELS, GEMINI_TTS_MODELS } from '../../../convex/lib/aiDefaults';
import { dropsStoredKey } from '../../../convex/lib/customEndpoint';
import type { AdminAITabProps } from '../types';
import { chooseProvider, providerOf } from './assistantSetup';

type Form = AdminAITabProps['settingsForm'];

interface AdvancedSetupProps {
    form: Form;
    patch: (values: Partial<Form>) => void;
}

const ModelOptions: React.FC<{ models: ReadonlyArray<{ id: string; label: string }>; current: string }> = ({ models, current }) => (
    <>
        {/* A model saved before the list changed must not look like the first of the list */}
        {current && !models.some(m => m.id === current) && <option value={current}>{current}</option>}
        {models.map(m => <option key={m.id} value={m.id}>{m.label}</option>)}
    </>
);

const GeminiModels: React.FC<AdvancedSetupProps> = ({ form, patch }) => (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Field label="Modelo à mão" hint="Escolher aqui substitui a opção Rápido, Equilibrado ou Qualidade.">
            <AdminSelect value={form.chatModel} onChange={e => patch({ chatModel: e.target.value, chatQuality: 'manual' })}>
                <ModelOptions models={GEMINI_CHAT_MODELS} current={form.chatModel} />
            </AdminSelect>
        </Field>
        <Field label="Modelo de reserva" hint="Responde quando o principal falha.">
            <AdminSelect value={form.chatModelFallback} onChange={e => patch({ chatModelFallback: e.target.value })}>
                <ModelOptions models={GEMINI_CHAT_MODELS} current={form.chatModelFallback} />
            </AdminSelect>
        </Field>
    </div>
);

const CustomServer: React.FC<AdvancedSetupProps> = ({ form, patch }) => {
    const { settings: saved } = useData();
    const keyLeft = Boolean(form.hasCustomApiKey && dropsStoredKey(saved, form));
    const keyHint = form.hasCustomApiKey && !keyLeft && !form.customApiKey ? 'Já há uma chave guardada. Deixe vazio para a manter.' : 'Deixe vazio se o servidor não pedir chave.';
    return (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <Field label="URL do servidor" hint="Compatível com a API da OpenAI e acessível pela internet, com https://.">
                <input value={form.customApiUrl ?? ''} onChange={e => patch({ customApiUrl: e.target.value })} className={STD_INPUT_CLASS} placeholder="https://ia.exemplo.pt/v1" />
            </Field>
            <Field label="Chave (opcional)" hint={keyHint}>
                <input type="password" autoComplete="off" value={form.customApiKey ?? ''} onChange={e => patch({ customApiKey: e.target.value })} className={STD_INPUT_CLASS} />
            </Field>
            <ModelPicker provider="custom" model={form.customModel ?? ''} onModelChange={customModel => patch({ customModel })} apiUrl={form.customApiUrl} apiKey={form.customApiKey} help="Por exemplo: llama3.1. Sem ferramentas, responde só com os dados essenciais." />
            {keyLeft && (
                <p role="status" className="rounded-xl border border-amber-400/30 bg-amber-400/10 p-3 text-xs text-amber-200 md:col-span-3">
                    Mudou o servidor. A chave guardada pertence ao anterior e não é enviada para este: escreva a chave de novo.
                </p>
            )}
        </div>
    );
};

/** Everything most associations never need, closed by default. */
export const AdvancedSetup: React.FC<AdvancedSetupProps> = ({ form, patch }) => {
    const provider = providerOf(form);
    return (
        <details open={provider === 'custom' || undefined} className="rounded-xl border border-white/10 bg-black/20">
            <summary className="flex min-h-11 cursor-pointer items-center rounded-xl px-4 text-sm font-semibold text-slate-300 hover:text-white focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand-500">Avançado</summary>
            <div className="space-y-5 px-4 pb-5 pt-2">
                <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm text-slate-200">
                    <input type="checkbox" checked={provider === 'custom'} onChange={e => patch(chooseProvider(form, e.target.checked ? 'custom' : 'openrouter'))} className="h-5 w-5 shrink-0 accent-brand-500" />
                    Usar um servidor próprio (Ollama, LM Studio, vLLM)
                </label>
                {provider === 'custom' && <CustomServer form={form} patch={patch} />}
                {provider === 'gemini' && <GeminiModels form={form} patch={patch} />}
                {provider === 'openrouter' && (
                    <ModelPicker
                        provider="openrouter"
                        model={form.openrouterModel ?? ''}
                        onModelChange={openrouterModel => patch({ openrouterModel, chatQuality: 'manual' })}
                        apiKey={form.openrouterApiKey}
                        help="Escolher aqui substitui a opção Rápido, Equilibrado ou Qualidade. O modelo deve aceitar ferramentas (tools)."
                        catalogUrl="https://openrouter.ai/models?supported_parameters=tools"
                    />
                )}
                <Field label="Voz (botão Ouvir)" hint="Usa sempre a chave do Google Gemini.">
                    <AdminSelect value={form.ttsModel} onChange={e => patch({ ttsModel: e.target.value })}>
                        <ModelOptions models={GEMINI_TTS_MODELS} current={form.ttsModel} />
                    </AdminSelect>
                </Field>
            </div>
        </details>
    );
};

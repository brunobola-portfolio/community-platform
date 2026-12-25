/** Decisions of the assistant setup screen, apart from it so they can be tested. */

import { formatUsd, isFreeModel } from '../../../convex/lib/aiCost';
import { DEFAULT_CHAT_MODEL, DEFAULT_OPENROUTER_MODEL, GEMINI_CHAT_TIERS, OPENROUTER_CHAT_TIERS, thousandQuestionsUsd, type ChatQuality } from '../../../convex/lib/aiDefaults';
import type { Settings } from '../../../types';

export type Provider = 'openrouter' | 'gemini' | 'custom';

/** Values the setup reads and writes; the key fields hold only what was typed now. */
export type SetupForm = Pick<Settings, 'aiProvider' | 'chatQuality' | 'chatModel' | 'openrouterModel' | 'openrouterApiKey' | 'customApiUrl' | 'customApiKey' | 'customModel'>;

export const providerOf = (form: SetupForm): Provider =>
    form.aiProvider === 'openrouter' || form.aiProvider === 'custom' ? form.aiProvider : 'gemini';

/** The option in use, or null when the model was typed by hand (or chosen before options existed). */
export const qualityOf = (form: SetupForm): ChatQuality | null =>
    form.chatQuality && form.chatQuality !== 'manual' ? form.chatQuality : null;

const tiersOf = (provider: Provider) => (provider === 'openrouter' ? OPENROUTER_CHAT_TIERS : GEMINI_CHAT_TIERS);

export function currentModel(form: SetupForm): string {
    const provider = providerOf(form);
    if (provider === 'custom') return form.customModel || '';
    const quality = qualityOf(form);
    if (quality) return tiersOf(provider)[quality].model;
    return provider === 'openrouter' ? form.openrouterModel || DEFAULT_OPENROUTER_MODEL : form.chatModel || DEFAULT_CHAT_MODEL;
}

/** Free models are slow and often refuse; the screen invites to change, it never changes by itself. */
export const onFreeModel = (form: SetupForm): boolean => providerOf(form) === 'openrouter' && isFreeModel(currentModel(form));

export interface QualityOption { id: ChatQuality; name: string; description: string; model: string; cost: string }

const WORDS: Array<Pick<QualityOption, 'id' | 'name' | 'description'>> = [
    { id: 'fast', name: 'Rápido', description: 'Começa a responder mais depressa. Chega para horários, agenda e inscrições.' },
    { id: 'balanced', name: 'Equilibrado', description: 'Pensa um pouco antes de responder. Melhor em perguntas com várias partes.' },
    { id: 'quality', name: 'Qualidade', description: 'As respostas mais cuidadas. Custa mais e pode demorar mais.' },
];

export function qualityOptions(provider: Provider): QualityOption[] {
    const tiers = tiersOf(provider);
    return WORDS.map(option => ({ ...option, model: tiers[option.id].model, cost: formatUsd(thousandQuestionsUsd(tiers[option.id])) }));
}

/**
 * Someone starting on OpenRouter gets "Rápido" ticked, in plain sight and before
 * saving. Someone who already had a model there keeps it, free or not.
 */
export function chooseProvider(form: SetupForm, next: Provider): Partial<SetupForm> {
    const fresh = next === 'openrouter' && !form.openrouterModel && !form.chatQuality;
    return { aiProvider: next, ...(fresh ? { chatQuality: 'fast' as const } : {}) };
}

/** What the "Testar" button sends: the form as it is, saved or not. Empty keys mean "use the stored one". */
export function testArgs(form: SetupForm) {
    const provider = providerOf(form);
    const typed = {
        openrouter: { model: form.openrouterModel, apiKey: form.openrouterApiKey },
        gemini: { model: form.chatModel },
        custom: { model: form.customModel, apiKey: form.customApiKey, apiUrl: form.customApiUrl },
    }[provider];
    const filled = Object.fromEntries(Object.entries(typed).filter(([, value]) => value)) as { model?: string; apiKey?: string; apiUrl?: string };
    return { provider, ...(provider !== 'custom' && form.chatQuality ? { quality: form.chatQuality } : {}), ...filled };
}

/** "1,2 s" */
export const seconds = (ms: number): string => `${(ms / 1000).toLocaleString('pt-PT', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} s`;

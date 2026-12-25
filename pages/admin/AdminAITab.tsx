
import React from 'react';
import { Bot, Shield, Image as LucideImage } from 'lucide-react';
import { STD_INPUT_CLASS, LABEL_CLASS } from './constants';
import { AdminSelect } from './components/AdminSelect';
import { ImageEngineSection } from './components/ImageEngineSection';
import { AIUsagePanel } from './ai/AIUsagePanel';
import { AssistantSetupSection } from './ai/AssistantSetupSection';
import { TestChatSection } from './ai/TestChatSection';
import { SaveBar } from './components/SaveBar';
import { useData } from '../../context/DataContext';
import type { AdminAITabProps } from './types';
import { Field } from './components/Field';
import { GEMINI_IMAGE_MODELS } from '../../convex/lib/aiDefaults';

/** Settings the test chat answers with; a difference here means the test is not what was typed. */
const CHAT_KEYS = ['enableChatbot', 'chatModel', 'chatModelFallback', 'aiSystemPromptExtra', 'aiGuardrailsEnabled', 'aiAllowedTopics', 'aiForbiddenTopics', 'aiProvider', 'chatQuality', 'openrouterModel', 'openrouterApiKey', 'customApiKey', 'customModel', 'customApiUrl'] as const;

/**
 * AI & Chatbot configuration tab.
 * Setup and its test come first: until the assistant works, the rest of the tab
 * means nothing. Costs follow, then behaviour, limits and images.
 */
export const AdminAITab: React.FC<AdminAITabProps> = ({
    settingsForm,
    onSettingsChange,
    onSave,
    isSaving = false,
}) => {
    const { settings: saved } = useData();
    const update = <K extends keyof typeof settingsForm>(key: K, value: (typeof settingsForm)[K]) => {
        onSettingsChange({ ...settingsForm, [key]: value });
    };
    // Two fields at once: consecutive `update` calls would each start from the same form and lose the first
    const patch = (values: Partial<typeof settingsForm>) => onSettingsChange({ ...settingsForm, ...values });
    const chatDirty = CHAT_KEYS.some(k => (settingsForm[k] ?? '') !== (saved[k] ?? ''));

    return (
        <div className="space-y-6 animate-fade-in-up">
            <AssistantSetupSection form={settingsForm} patch={patch} />
            <ChatbotConfig settingsForm={settingsForm} update={update} />
            <TestChatSection enabled={saved.enableChatbot !== false} bubbleVisible={saved.showChatbotBubble !== false} dirty={chatDirty} />
            <AIUsagePanel budgetUsd={settingsForm.aiMonthlyBudgetUsd} onBudgetChange={v => update('aiMonthlyBudgetUsd', v)} />
            <GuardrailsConfig settingsForm={settingsForm} update={update} />
            <ImageGenerationConfig settingsForm={settingsForm} update={update} />
            <ImageEngineSection settingsForm={settingsForm} update={update} />

            <SaveBar onSave={onSave} isSaving={isSaving} dirty={chatDirty} />
        </div>
    );
};

// ── Chatbot Config Section ──────────────────────────────────────────────────

interface ConfigSectionProps {
    settingsForm: AdminAITabProps['settingsForm'];
    update: <K extends keyof AdminAITabProps['settingsForm']>(key: K, value: AdminAITabProps['settingsForm'][K]) => void;
}

const ChatbotConfig: React.FC<ConfigSectionProps> = ({ settingsForm, update }) => (
    <div className="bg-dark-surface border border-white/10 rounded-2xl p-6">
        <h3 className="text-xl font-serif text-white mb-6 flex items-center gap-2">
            <Bot className="text-brand-400" /> Assistente no site
        </h3>
        <div className="space-y-4">
            <ToggleRow label="Assistente ligado" description="Quem visita o site pode fazer perguntas" checked={settingsForm.enableChatbot} onChange={v => update('enableChatbot', v)} />
            <ToggleRow label="Mostrar o botão do assistente" description="Botão no canto inferior direito, em todas as páginas" checked={settingsForm.showChatbotBubble} onChange={v => update('showChatbotBubble', v)} />
            <div>
                <label htmlFor="ai-prompt-extra" className={LABEL_CLASS}>Instruções extra</label>
                <textarea id="ai-prompt-extra" rows={3} value={settingsForm.aiSystemPromptExtra ?? ''} onChange={e => update('aiSystemPromptExtra', e.target.value)} className={STD_INPUT_CLASS} placeholder="Lembrar sempre o horário da secretaria." />
                <p className="text-slate-400 text-xs mt-1">O assistente segue estes pedidos em todas as respostas (até 500 caracteres).</p>
            </div>
        </div>
    </div>
);

// ── Guardrails Config ───────────────────────────────────────────────────────

const GuardrailsConfig: React.FC<ConfigSectionProps> = ({ settingsForm, update }) => (
    <div className="bg-dark-surface border border-white/10 rounded-2xl p-6">
        <h3 className="text-xl font-serif text-white mb-6 flex items-center gap-2">
            <Shield className="text-amber-400" /> Limites e segurança
        </h3>
        <div className="space-y-4">
            <ToggleRow label="Proteção ligada" description="Bloqueia tentativas de mudar as regras do assistente. Os temas abaixo aplicam-se sempre" checked={settingsForm.aiGuardrailsEnabled} onChange={v => update('aiGuardrailsEnabled', v)} />
            <div>
                <label htmlFor="ai-allowed-topics" className={LABEL_CLASS}>Temas permitidos</label>
                <input id="ai-allowed-topics" maxLength={200} value={settingsForm.aiAllowedTopics ?? ''} onChange={e => update('aiAllowedTopics', e.target.value)} className={STD_INPUT_CLASS} placeholder="associação, localidade, eventos, cultura, desporto, comunidade" />
                <p className="text-slate-400 text-xs mt-1">Separados por vírgula. O assistente fala só destes temas.</p>
            </div>
            <div>
                <label htmlFor="ai-forbidden-topics" className={LABEL_CLASS}>Temas proibidos</label>
                <input id="ai-forbidden-topics" maxLength={200} value={settingsForm.aiForbiddenTopics ?? ''} onChange={e => update('aiForbiddenTopics', e.target.value)} className={STD_INPUT_CLASS} placeholder="política partidária, religião, aconselhamento médico, conteúdo adulto" />
                <p className="text-slate-400 text-xs mt-1">Separados por vírgula. Perguntas sobre estes temas são recusadas educadamente.</p>
            </div>
        </div>
    </div>
);

// ── Image Generation Config ─────────────────────────────────────────────────

const ImageGenerationConfig: React.FC<ConfigSectionProps> = ({ settingsForm, update }) => (
    <div className="bg-dark-surface border border-white/10 rounded-2xl p-6">
        <h3 className="text-xl font-serif text-white mb-6 flex items-center gap-2">
            <LucideImage className="text-purple-400" /> Geração de Imagens
        </h3>
        <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Field label="Modelo de Imagem"><AdminSelect value={settingsForm.imageModel} onChange={e => update('imageModel', e.target.value)}>
                        {GEMINI_IMAGE_MODELS.map(m => <option key={m.id} value={m.id}>{m.label}</option>)}
                    </AdminSelect></Field>
                <Field label="Resolução Padrão"><AdminSelect value={settingsForm.imageResolution ?? '1k'} onChange={e => update('imageResolution', e.target.value)}>
                        <option value="1k">1K (1024x1024) -- Rápido</option>
                        <option value="2k">2K (2048x2048) -- Qualidade</option>
                        <option value="4k">4K (4096x4096) -- Máxima (só Pro)</option>
                    </AdminSelect></Field>
            </div>
            <Field label="Estilo Visual Padrão"><textarea rows={2} value={settingsForm.defaultImageStyle} onChange={e => update('defaultImageStyle', e.target.value)} className={STD_INPUT_CLASS} placeholder="Cinematic lighting, photorealistic, 4k, community atmosphere, warm tones" /></Field>
            <Field label="Tom do Conteúdo"><AdminSelect value={settingsForm.contentTone} onChange={e => update('contentTone', e.target.value)}>
                    <option value="Profissional e Inspirador">Profissional e Inspirador</option>
                    <option value="Informal e Amigável">Informal e Amigável</option>
                    <option value="Formal e Institucional">Formal e Institucional</option>
                    <option value="Jovem e Dinâmico">Jovem e Dinâmico</option>
                </AdminSelect></Field>
        </div>
    </div>
);

// ── Toggle Row ──────────────────────────────────────────────────────────────

interface ToggleRowProps {
    label: string;
    description: string;
    checked: boolean;
    onChange: (value: boolean) => void;
}

const ToggleRow: React.FC<ToggleRowProps> = ({ label, description, checked, onChange }) => (
    <div className="flex items-center justify-between">
        <div>
            <span className="text-white text-sm">{label}</span>
            <p className="text-slate-400 text-xs mt-0.5">{description}</p>
        </div>
        <input type="checkbox" className="accent-brand-500 w-5 h-5" checked={checked} onChange={e => onChange(e.target.checked)} />
    </div>
);

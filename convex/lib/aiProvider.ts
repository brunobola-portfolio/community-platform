/**
 * Provider choice, and the plain request used by text enhancement and the
 * studio. The assistant streams through lib/aiChat instead.
 *
 * The portal defaults to Google Gemini (grounding, TTS and image generation
 * stay Gemini-only), but chat and text enhancement can be served by any OpenAI-compatible endpoint: OpenRouter or a self-hosted model
 * (Ollama, LM Studio, vLLM). Selection and credentials live in the settings
 * table (Admin > IA & Chatbot) with env vars as fallback.
 */

export type AiProviderKind = "gemini" | "openrouter" | "custom";

export interface ProviderSettings {
    aiProvider?: string;
    chatQuality?: string;
    openrouterApiKey?: string;
    openrouterModel?: string;
    customApiUrl?: string;
    customApiKey?: string;
    customModel?: string;
}

export interface ResolvedProvider {
    kind: AiProviderKind;
    /** OpenAI-compatible base URL, only for non-Gemini providers */
    baseUrl?: string;
    apiKey?: string;
    model?: string;
}

import { DEFAULT_OPENROUTER_MODEL, OPENROUTER_CHAT_TIERS, type ChatQuality, type ChatTier } from "./aiDefaults";
import { resolveCustomEndpoint, type CustomEndpoint } from "./customEndpoint";
import { openRouterCost, type CostMeter, type OpenRouterUsage } from "./aiCost";

const OPENROUTER_BASE_URL = "https://openrouter.ai/api/v1";
const COMPLETION_TIMEOUT_MS = 60_000;

/** The option picked in the backoffice, or null when the model is typed by hand (or was, before options existed). */
export function chosenTier(tiers: Record<ChatQuality, ChatTier>, quality: string | undefined): ChatTier | null {
    return quality === "fast" || quality === "balanced" || quality === "quality" ? tiers[quality] : null;
}

/** The admin's own server; `typed` is what the form holds and was not saved yet. */
export function customEndpoint(settings: ProviderSettings | null, typed: { url?: string; key?: string } = {}): CustomEndpoint {
    return resolveCustomEndpoint({
        typedUrl: typed.url, typedKey: typed.key,
        storedUrl: settings?.customApiUrl, storedKey: settings?.customApiKey,
        envUrl: process.env.CUSTOM_AI_URL, envKey: process.env.CUSTOM_AI_API_KEY,
    });
}

export function resolveProvider(settings: ProviderSettings | null): ResolvedProvider {
    const kind = (settings?.aiProvider ?? process.env.AI_PROVIDER ?? "gemini") as AiProviderKind;

    if (kind === "openrouter") {
        return {
            kind,
            baseUrl: OPENROUTER_BASE_URL,
            apiKey: settings?.openrouterApiKey || process.env.OPENROUTER_API_KEY,
            model: chosenTier(OPENROUTER_CHAT_TIERS, settings?.chatQuality)?.model || settings?.openrouterModel || process.env.OPENROUTER_MODEL || DEFAULT_OPENROUTER_MODEL,
        };
    }
    if (kind === "custom") {
        const { baseUrl, apiKey } = customEndpoint(settings);
        return {
            kind,
            baseUrl,
            apiKey,
            model: settings?.customModel || process.env.CUSTOM_AI_MODEL || "llama3.1",
        };
    }
    return { kind: "gemini" };
}

export interface ChatMessage {
    role: "system" | "user" | "assistant";
    content: string;
}

/**
 * Call an OpenAI-compatible /chat/completions endpoint. Returns the assistant
 * text. Throws on missing configuration or upstream failure; callers map the
 * error into the existing ERR_* token flow. OpenRouter's reported price goes
 * into the meter; a custom endpoint's price is unknown and left out.
 */
export async function openAiCompatibleChat(
    provider: ResolvedProvider,
    messages: ChatMessage[],
    meter?: CostMeter,
): Promise<string> {
    if (!provider.baseUrl) {
        throw new Error("Endpoint do fornecedor de IA não configurado (customApiUrl).");
    }
    if (provider.kind === "openrouter" && !provider.apiKey) {
        throw new Error("OPENROUTER_API_KEY não configurada (Admin > IA & Chatbot ou Convex env).");
    }

    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (provider.apiKey) headers["Authorization"] = `Bearer ${provider.apiKey}`;
    if (provider.kind === "openrouter") {
        // Attribution headers recommended by OpenRouter
        headers["HTTP-Referer"] = process.env.SITE_URL ?? "https://github.com/brunobola-portfolio/community-platform";
        headers["X-Title"] = "Community Platform";
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), COMPLETION_TIMEOUT_MS);
    try {
        const res = await fetch(`${provider.baseUrl}/chat/completions`, {
            method: "POST",
            headers,
            signal: controller.signal,
            body: JSON.stringify({
                model: provider.model,
                messages,
                temperature: 0.7,
                ...(provider.kind === "openrouter" ? { usage: { include: true } } : {}),
            }),
        });
        if (!res.ok) {
            const body = await res.text().catch(() => "");
            throw new Error(`Fornecedor de IA devolveu HTTP ${res.status}: ${body.slice(0, 200)}`);
        }
        const data = (await res.json()) as {
            choices?: Array<{ message?: { content?: string } }>;
            usage?: OpenRouterUsage;
        };
        if (provider.kind === "openrouter") meter?.add(openRouterCost(provider.model, data.usage));
        const text = data.choices?.[0]?.message?.content;
        if (!text) throw new Error("Fornecedor de IA devolveu resposta vazia.");
        return text;
    } finally {
        clearTimeout(timer);
    }
}

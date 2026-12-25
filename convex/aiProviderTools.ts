/**
 * Admin-only diagnostics for the AI provider settings UI: connection test
 * and model discovery. Form values take precedence over stored settings so
 * the admin can validate before saving; secrets left blank in the form fall
 * back to the stored key (write-only fields never round-trip to the client),
 * and only for the address that key was saved with (lib/customEndpoint.ts).
 */

import { GEMINI_CHAT_MODELS } from "./lib/aiDefaults";
import { action } from "./_generated/server";
import { v, ConvexError } from "convex/values";
import { api, internal } from "./_generated/api";
import { createCostMeter } from "./lib/aiCost";
import { logAiUsage } from "./lib/aiGuards";
import { AI_FEATURE } from "./lib/aiUsageStats";
import { customEndpoint } from "./lib/aiProvider";
import { explainFailure, missingSetup } from "./lib/aiChat/diagnose";
import { ProviderError, errorText } from "./lib/aiChat/errors";
import { chatCandidates } from "./lib/aiChat/models";
import { converse, type AssistantSettings } from "./lib/aiChat/run";

const MODELS_TIMEOUT_MS = 15_000;
const TEST_QUESTION = "Quais são os próximos eventos e onde fica a sede?";

const providerKind = v.union(v.literal("gemini"), v.literal("openrouter"), v.literal("custom"));

interface FormValues {
    provider: "gemini" | "openrouter" | "custom";
    quality?: string;
    model?: string;
    apiUrl?: string;
    apiKey?: string;
}

/** The stored settings with what is typed in the form on top, so a test needs no saving first. */
function withForm(stored: AssistantSettings | null, form: FormValues): AssistantSettings {
    const { provider, model, apiKey } = form;
    // Never the stored key with a typed address: customEndpoint pairs them
    const endpoint = provider === "custom" ? customEndpoint(stored, { url: form.apiUrl, key: apiKey }) : null;
    if (endpoint?.error) throw new ConvexError(endpoint.error);
    return {
        ...stored,
        aiProvider: provider,
        chatQuality: form.quality,
        ...(provider === "gemini" && model ? { chatModel: model } : {}),
        ...(provider === "openrouter" ? { openrouterApiKey: apiKey || stored?.openrouterApiKey, openrouterModel: model || stored?.openrouterModel } : {}),
        ...(endpoint ? { customApiUrl: endpoint.baseUrl, customApiKey: endpoint.apiKey, customModel: model || stored?.customModel } : {}),
    };
}

export interface ProviderTest {
    ok: boolean;
    model: string;
    question: string;
    /** What a visitor waits before reading anything. */
    firstTokenMs?: number;
    totalMs: number;
    answer?: string;
    costUsd?: number;
    error?: string;
}

/**
 * Asks the chosen model a real question with the site's real data, through the
 * same code a visitor's question takes. Only that model is asked: a fallback
 * answering for it would hide the problem the admin is testing for.
 */
export const testProvider = action({
    args: {
        provider: providerKind,
        quality: v.optional(v.string()),
        model: v.optional(v.string()),
        apiUrl: v.optional(v.string()),
        apiKey: v.optional(v.string()),
    },
    handler: async (ctx, args): Promise<ProviderTest> => {
        const userId: string = await ctx.runQuery(api.lib.actionAuth.checkAdminAuth);
        const now = Date.now();
        const stored: AssistantSettings | null = await ctx.runQuery(internal.settings.getForAI);
        const settings = withForm(stored, args);
        const [candidate] = chatCandidates(settings);
        const base = { question: TEST_QUESTION, model: candidate?.model ?? "" };
        // chatCandidates adds Gemini behind OpenRouter; reaching it first means the chosen provider has no key
        if (!candidate || candidate.kind !== args.provider) return { ...base, ok: false, totalMs: 0, error: missingSetup(args.provider) };

        const meter = createCostMeter();
        const log = { userId, action: "chat", feature: AI_FEATURE.chat, model: candidate.model, startedAt: now, classification: "TESTE" };
        try {
            const essentials = await ctx.runQuery(internal.lib.aiChat.data.essentials, { now });
            const result = await converse(ctx, { message: TEST_QUESTION, settings, essentials, candidates: [candidate], signedIn: false, now, addCost: meter.add }, () => undefined);
            if (result.timedOut) throw new ProviderError("timeout: sem resposta");
            await logAiUsage(ctx, { ...log, costUsd: meter.total });
            return { ...base, ok: true, firstTokenMs: result.firstTextMs, totalMs: Date.now() - now, answer: result.text, costUsd: meter.total };
        } catch (error) {
            await logAiUsage(ctx, { ...log, costUsd: meter.total, error: errorText(error) });
            return { ...base, ok: false, totalMs: Date.now() - now, error: explainFailure(error, args.provider) };
        }
    },
});

export const listModels = action({
    args: {
        provider: v.string(),
        apiUrl: v.optional(v.string()),
        apiKey: v.optional(v.string()),
    },
    handler: async (ctx, args): Promise<{ id: string; name: string }[]> => {
        await ctx.runQuery(api.lib.actionAuth.checkAdminAuth);

        if (args.provider === "openrouter") {
            // Public catalog endpoint; no key required
            const data = await fetchJson("https://openrouter.ai/api/v1/models");
            const models = (data as { data?: Array<{ id?: string; name?: string }> }).data ?? [];
            return models
                .filter((m): m is { id: string; name?: string } => Boolean(m.id))
                .map((m) => ({ id: m.id, name: m.name ?? m.id }))
                .sort((a, b) => a.id.localeCompare(b.id));
        }

        if (args.provider === "custom") {
            const stored = await ctx.runQuery(internal.settings.getForAI);
            const { baseUrl, apiKey, error } = customEndpoint(stored, { url: args.apiUrl, key: args.apiKey });
            if (error) throw new ConvexError(error);
            const headers: Record<string, string> = {};
            if (apiKey) headers["Authorization"] = `Bearer ${apiKey}`;
            const data = await fetchJson(`${baseUrl}/models`, headers);
            const models = (data as { data?: Array<{ id?: string }> }).data ?? [];
            return models
                .filter((m): m is { id: string } => Boolean(m.id))
                .map((m) => ({ id: m.id, name: m.id }))
                .sort((a, b) => a.id.localeCompare(b.id));
        }

        // Gemini has no public list endpoint worth exposing; curated set kept
        // in sync with the AdminAITab selectors (2.0 family retired 2026-06)
        return GEMINI_CHAT_MODELS.map((m) => ({ id: m.id, name: m.label }));
    },
});

async function fetchJson(url: string, headers: Record<string, string> = {}): Promise<unknown> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), MODELS_TIMEOUT_MS);
    try {
        const res = await fetch(url, { headers, signal: controller.signal });
        if (!res.ok) {
            const body = await res.text().catch(() => "");
            throw new ConvexError(`O endpoint devolveu HTTP ${res.status}${body ? `: ${body.slice(0, 120)}` : ""}`);
        }
        return await res.json();
    } catch (e) {
        if (e instanceof ConvexError) throw e;
        throw new ConvexError(shortError(e));
    } finally {
        clearTimeout(timer);
    }
}

function shortError(e: unknown): string {
    if (e instanceof Error) {
        if (e.name === "AbortError") return "O pedido excedeu o tempo limite.";
        return e.message.slice(0, 200);
    }
    return "Erro desconhecido.";
}

/** Approximate GPT Image 2 cost per poster, measured on 2026-10-04 (~0.23 USD). */
const GPT_IMAGE_POSTER_USD = 0.23;

/**
 * Remaining OpenRouter balance, so the admin sees when posters are about to
 * fall back to Gemini. Null when there is no key or OpenRouter does not answer.
 */
export const openRouterBalance = action({
    args: {},
    handler: async (ctx): Promise<{ remainingUsd: number; postersLeft: number } | null> => {
        await ctx.runQuery(api.lib.actionAuth.checkAdminAuth);
        const stored = await ctx.runQuery(internal.settings.getForAI);
        const key = stored?.openrouterApiKey || process.env.OPENROUTER_API_KEY;
        if (!key) return null;
        try {
            const res = await fetch("https://openrouter.ai/api/v1/credits", {
                headers: { Authorization: `Bearer ${key}` },
                signal: AbortSignal.timeout(MODELS_TIMEOUT_MS),
            });
            if (!res.ok) return null;
            const body = (await res.json()) as { data?: { total_credits?: number; total_usage?: number } };
            const remainingUsd = Math.max(0, (body.data?.total_credits ?? 0) - (body.data?.total_usage ?? 0));
            return { remainingUsd, postersLeft: Math.floor(remainingUsd / GPT_IMAGE_POSTER_USD) };
        } catch {
            return null;
        }
    },
});

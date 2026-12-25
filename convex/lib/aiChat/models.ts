/**
 * Which models may answer, in order. The rule that matters: an instance on a
 * free model is never moved to a paid one, not even as a fallback; the bill only
 * starts when someone picks an option in the backoffice.
 */

import {
  DEFAULT_CHAT_MODEL,
  DEFAULT_CHAT_MODEL_FALLBACK,
  GEMINI_CHAT_TIERS,
  OPENROUTER_CHAT_TIERS,
  OPENROUTER_FALLBACK_MODELS,
  OPENROUTER_PAID_FALLBACKS,
  geminiEffort,
  isAuthError,
  openRouterEffort,
} from "../aiDefaults";
import { isFreeModel } from "../aiCost";
import { chosenTier, resolveProvider, type ProviderSettings } from "../aiProvider";
import { ProviderError, errorText } from "./errors";
import type { Candidate } from "./types";

const GEMINI_BASE_URL = "https://generativelanguage.googleapis.com/v1beta/openai";

export interface ChatModelSettings extends ProviderSettings {
  chatModel?: string;
  chatModelFallback?: string;
}

function unique(candidates: Candidate[]): Candidate[] {
  return candidates.filter((c, i) => candidates.findIndex((o) => o.kind === c.kind && o.model === c.model) === i);
}

function geminiCandidates(settings: ChatModelSettings | null): Candidate[] {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return [];
  const base = { kind: "gemini" as const, baseUrl: GEMINI_BASE_URL, apiKey };
  const tier = chosenTier(GEMINI_CHAT_TIERS, settings?.chatQuality);
  const first = tier
    ? { ...base, model: tier.model, effort: tier.effort }
    : (() => {
      const model = settings?.chatModel || process.env.GEMINI_CHAT_MODEL || DEFAULT_CHAT_MODEL;
      return { ...base, model, effort: geminiEffort(model) };
    })();
  const rest = [settings?.chatModelFallback || process.env.GEMINI_CHAT_MODEL_FALLBACK || DEFAULT_CHAT_MODEL_FALLBACK, DEFAULT_CHAT_MODEL_FALLBACK];
  return unique([first, ...rest.map((model) => ({ ...base, model, effort: geminiEffort(model) }))]);
}

function openRouterCandidates(settings: ChatModelSettings | null): Candidate[] {
  const { apiKey, baseUrl = "", model = "" } = resolveProvider(settings);
  if (!apiKey) return [];
  const base = { kind: "openrouter" as const, baseUrl, apiKey };
  const tier = chosenTier(OPENROUTER_CHAT_TIERS, settings?.chatQuality);
  const first: Candidate = { ...base, model, effort: tier?.effort ?? openRouterEffort(model) };
  const paid = isFreeModel(model) ? [] : OPENROUTER_PAID_FALLBACKS.map((f) => ({ ...base, ...f }));
  const free = OPENROUTER_FALLBACK_MODELS.map((slug) => ({ ...base, model: slug, effort: openRouterEffort(slug) }));
  return unique([first, ...paid, ...free]);
}

/** Empty when nothing is configured. A self-hosted endpoint has no fallback: its questions are not sent elsewhere. */
export function chatCandidates(settings: ChatModelSettings | null): Candidate[] {
  const provider = resolveProvider(settings);
  if (provider.kind === "custom") {
    return provider.baseUrl ? [{ kind: "custom", baseUrl: provider.baseUrl, apiKey: provider.apiKey, model: provider.model ?? "" }] : [];
  }
  if (provider.kind === "gemini") return geminiCandidates(settings);
  // The light Gemini model anchors the chain when the deployment also has that key
  return [...openRouterCandidates(settings), ...geminiCandidates({ chatModel: DEFAULT_CHAT_MODEL_FALLBACK })];
}

/**
 * Index of the next candidate worth asking, or -1. A rejected key fails for
 * every model of that provider; an empty balance only for the paid ones.
 */
export function nextCandidate(candidates: Candidate[], index: number, error: unknown): number {
  const current = candidates[index];
  const status = error instanceof ProviderError ? error.status : undefined;
  const badKey = status === undefined ? isAuthError(errorText(error)) : status === 401 || status === 403;
  return candidates.findIndex((c, i) => {
    if (i <= index) return false;
    if (c.kind !== current.kind) return true;
    if (badKey) return false;
    return status === 402 ? isFreeModel(c.model) : true;
  });
}

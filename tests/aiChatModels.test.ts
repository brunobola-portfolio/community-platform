import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { chatCandidates, nextCandidate } from '../convex/lib/aiChat/models';
import { ProviderError } from '../convex/lib/aiChat/errors';
import { corsHeaders, parseQuestion } from '../convex/lib/aiChat/route';
import { isFreeModel } from '../convex/lib/aiCost';
import { CHAT_QUALITIES, GEMINI_CHAT_TIERS, OPENROUTER_CHAT_TIERS, openRouterEffort, thousandQuestionsUsd } from '../convex/lib/aiDefaults';
import { resolveProvider } from '../convex/lib/aiProvider';

beforeEach(() => {
  for (const name of ['GEMINI_API_KEY', 'OPENROUTER_API_KEY', 'OPENROUTER_MODEL', 'AI_PROVIDER', 'GEMINI_CHAT_MODEL', 'GEMINI_CHAT_MODEL_FALLBACK']) vi.stubEnv(name, '');
});
afterEach(() => { vi.unstubAllEnvs(); });

const openrouter = { aiProvider: 'openrouter', openrouterApiKey: 'k' };
const models = (settings: Parameters<typeof chatCandidates>[0]) => chatCandidates(settings).map((c) => c.model);

describe('chatCandidates', () => {
  it('never puts a paid model behind a free one', () => {
    for (const openrouterModel of ['openrouter/free', 'google/gemma-4-26b-a4b-it:free', undefined]) {
      expect(models({ ...openrouter, openrouterModel }).filter((m) => !isFreeModel(m))).toEqual([]);
    }
  });

  it('keeps a model typed by hand first, then cheap paid ones, then free', () => {
    const list = models({ ...openrouter, openrouterModel: 'some/model', chatQuality: 'manual' });
    expect(list[0]).toBe('some/model');
    const firstFree = list.findIndex(isFreeModel);
    expect(firstFree).toBeGreaterThan(1);
    expect(list.slice(firstFree).every(isFreeModel)).toBe(true);
  });

  it('uses the chosen option instead of the stored model', () => {
    expect(models({ ...openrouter, openrouterModel: 'openrouter/free', chatQuality: 'fast' })[0]).toBe(OPENROUTER_CHAT_TIERS.fast.model);
    // Text enhancement follows the same choice
    expect(resolveProvider({ ...openrouter, openrouterModel: 'openrouter/free', chatQuality: 'fast' }).model).toBe(OPENROUTER_CHAT_TIERS.fast.model);
  });

  it('never repeats a model', () => {
    for (const chatQuality of CHAT_QUALITIES) {
      const list = models({ ...openrouter, chatQuality });
      expect(new Set(list).size).toBe(list.length);
    }
  });

  it('adds Gemini at the end only when its key exists', () => {
    vi.stubEnv('GEMINI_API_KEY', 'g');
    expect(chatCandidates({ ...openrouter, chatQuality: 'fast' }).at(-1)?.kind).toBe('gemini');
    expect(models({ aiProvider: 'gemini', chatQuality: 'quality' })[0]).toBe(GEMINI_CHAT_TIERS.quality.model);
    expect(models({ chatModel: 'gemini-3.5-flash', chatModelFallback: 'gemini-3.5-flash-lite' })).toEqual(['gemini-3.5-flash', 'gemini-3.5-flash-lite']);
  });

  it('does not send the questions of a self-hosted model anywhere else', () => {
    vi.stubEnv('GEMINI_API_KEY', 'g');
    vi.stubEnv('OPENROUTER_API_KEY', 'k');
    expect(chatCandidates({ aiProvider: 'custom', customApiUrl: 'http://localhost:11434/v1/', customModel: 'llama' })).toEqual([
      { kind: 'custom', baseUrl: 'http://localhost:11434/v1', apiKey: undefined, model: 'llama' },
    ]);
  });
});

describe('nextCandidate', () => {
  const list = [
    { kind: 'openrouter' as const, baseUrl: '', model: 'paid/one' },
    { kind: 'openrouter' as const, baseUrl: '', model: 'paid/two' },
    { kind: 'openrouter' as const, baseUrl: '', model: 'x/y:free' },
    { kind: 'gemini' as const, baseUrl: '', model: 'gemini' },
  ];

  it('skips what would fail the same way', () => {
    expect(nextCandidate(list, 0, new ProviderError('timeout'))).toBe(1);
    expect(nextCandidate(list, 0, new ProviderError('HTTP 402', 402))).toBe(2);
    expect(nextCandidate(list, 0, new ProviderError('HTTP 401', 401))).toBe(3);
    expect(nextCandidate(list, 3, new ProviderError('HTTP 500', 500))).toBe(-1);
  });
});

describe('options', () => {
  it('switches thinking off only where it is optional', () => {
    expect(openRouterEffort('google/gemma-4-31b-it:free')).toBe('none');
    expect(openRouterEffort('google/gemini-3.8-flash')).toBe('low');
    expect(openRouterEffort('openai/gpt-6.1-terra-pro')).toBe('low');
  });

  it('gets no cheaper as quality goes up', () => {
    for (const tiers of [OPENROUTER_CHAT_TIERS, GEMINI_CHAT_TIERS]) {
      const [fast, balanced, quality] = CHAT_QUALITIES.map((q) => thousandQuestionsUsd(tiers[q]));
      expect(fast).toBeLessThan(balanced);
      expect(balanced).toBeLessThan(quality);
    }
  });
});

describe('streaming route', () => {
  it('lets only the site read the answers', () => {
    const site = 'https://acr.example/';
    expect(corsHeaders('https://acr.example', site)?.['Access-Control-Allow-Origin']).toBe('https://acr.example');
    expect(corsHeaders('https://www.acr.example', site)?.['Access-Control-Allow-Origin']).toBe('https://www.acr.example');
    expect(corsHeaders('https://acr.example', 'https://www.acr.example')).not.toBeNull();
    expect(corsHeaders('http://www.acr.example', site)).toBeNull();
    expect(corsHeaders('https://www.evil.example', site)).toBeNull();
    expect(corsHeaders('https://evil.example', site)).toBeNull();
    expect(corsHeaders('http://localhost:3000', site)).toBeNull();
    expect(corsHeaders('http://localhost:5180', 'http://localhost:3000')).not.toBeNull();
    expect(corsHeaders('http://localhost.evil.example', undefined)).toBeNull();
  });

  it('takes a question and nothing else', () => {
    const body = { message: 'olá', model: 'expensive/one', history: [{ role: 'user', text: 'a' }, { role: 'system', text: 'b' }, null] };
    expect(parseQuestion(JSON.stringify(body))).toEqual({ message: 'olá', sessionId: undefined, history: [{ role: 'user', text: 'a' }] });
    for (const bad of ['', '[]', 'null', '{"message":" "}', '{"message":3}', JSON.stringify({ message: 'x'.repeat(50_000) })]) expect(parseQuestion(bad)).toBeNull();
  });
});

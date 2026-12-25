import { describe, expect, it } from 'vitest';
import { explainFailure } from '../convex/lib/aiChat/diagnose';
import { ProviderError } from '../convex/lib/aiChat/errors';
import { OPENROUTER_CHAT_TIERS } from '../convex/lib/aiDefaults';
import { chooseProvider, currentModel, onFreeModel, qualityOf, qualityOptions, testArgs, type SetupForm } from '../pages/admin/ai/assistantSetup';

const form = (over: Partial<SetupForm> = {}): SetupForm => ({ chatModel: 'gemini-3.5-flash', ...over });

describe('assistant setup', () => {
  it('invites an instance on a free model to change, and only that one', () => {
    expect(onFreeModel(form({ aiProvider: 'openrouter', openrouterModel: 'openrouter/free' }))).toBe(true);
    expect(onFreeModel(form({ aiProvider: 'openrouter' }))).toBe(true);
    expect(onFreeModel(form({ aiProvider: 'openrouter', openrouterModel: 'some/paid' }))).toBe(false);
    expect(onFreeModel(form({ aiProvider: 'openrouter', openrouterModel: 'openrouter/free', chatQuality: 'fast' }))).toBe(false);
    expect(onFreeModel(form())).toBe(false);
  });

  it('never picks a paid option for someone who already had a model', () => {
    expect(chooseProvider(form(), 'openrouter')).toEqual({ aiProvider: 'openrouter', chatQuality: 'fast' });
    expect(chooseProvider(form({ openrouterModel: 'openrouter/free' }), 'openrouter')).toEqual({ aiProvider: 'openrouter' });
    expect(chooseProvider(form({ chatQuality: 'manual' }), 'openrouter')).toEqual({ aiProvider: 'openrouter' });
  });

  it('shows the model that really answers', () => {
    expect(currentModel(form())).toBe('gemini-3.5-flash');
    expect(currentModel(form({ aiProvider: 'openrouter', chatQuality: 'quality', openrouterModel: 'x/y' }))).toBe(OPENROUTER_CHAT_TIERS.quality.model);
    expect(currentModel(form({ aiProvider: 'openrouter', chatQuality: 'manual', openrouterModel: 'x/y' }))).toBe('x/y');
    expect(qualityOf(form({ chatQuality: 'manual' }))).toBeNull();
  });

  it('prices every option', () => {
    for (const provider of ['openrouter', 'gemini'] as const) for (const option of qualityOptions(provider)) expect(option.cost).toMatch(/^\d+,\d+ \$$/);
  });

  it('tests what is on the form and leaves empty keys to the server', () => {
    expect(testArgs(form({ aiProvider: 'openrouter', chatQuality: 'fast', openrouterApiKey: '' }))).toEqual({ provider: 'openrouter', quality: 'fast' });
    expect(testArgs(form({ aiProvider: 'custom', chatQuality: 'fast', customApiUrl: 'https://ia.exemplo.pt/v1' }))).toEqual({ provider: 'custom', apiUrl: 'https://ia.exemplo.pt/v1' });
  });
});

describe('explainFailure', () => {
  it.each([[401, /chave foi recusada/], [402, /não tem saldo/], [404, /retirado/], [429, /limitar/], [503, /com problemas/]])('says what HTTP %i means', (status, words) => {
    expect(explainFailure(new ProviderError(`HTTP ${status}: raw`, status), 'openrouter')).toMatch(words);
  });

  it('covers silence and unreachable servers', () => {
    expect(explainFailure(new ProviderError('timeout: sem resposta'), 'openrouter')).toMatch(/demorou/);
    expect(explainFailure(new TypeError('fetch failed'), 'custom')).toMatch(/servidor próprio/);
  });
});

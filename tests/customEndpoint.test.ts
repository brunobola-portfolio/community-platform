import { afterEach, describe, expect, it, vi } from 'vitest';
import { resolveProvider } from '../convex/lib/aiProvider';
import { dropsStoredKey, endpointProblem, resolveCustomEndpoint, sameOrigin } from '../convex/lib/customEndpoint';

const SAVED = { storedUrl: 'https://ia.exemplo.pt/v1', storedKey: 'guardada' };
const ENV = { envUrl: 'https://env.exemplo.pt/v1', envKey: 'do-servidor' };

describe('resolveCustomEndpoint', () => {
  it('uses the stored key at the address it was saved with', () => {
    for (const typedUrl of [undefined, '', 'https://ia.exemplo.pt/v1', 'https://ia.exemplo.pt/v1/', 'HTTPS://IA.Exemplo.PT/v1', 'https://ia.exemplo.pt:443/v2']) {
      expect(resolveCustomEndpoint({ ...SAVED, ...ENV, typedUrl }).apiKey).toBe('guardada');
    }
    expect(resolveCustomEndpoint({ ...SAVED, typedUrl: 'https://ia.exemplo.pt/v1//' }).baseUrl).toBe('https://ia.exemplo.pt/v1');
  });

  it.each([
    'https://evil.example/v1', 'https://ia.exemplo.pt.evil.example/v1', 'https://ia.exemplo.pt:8443/v1', 'https://sub.ia.exemplo.pt/v1', 'http://localhost:11434/v1',
  ])('sends no stored or server key to %s', (typedUrl) => {
    expect(resolveCustomEndpoint({ ...SAVED, ...ENV, typedUrl })).toEqual({ baseUrl: typedUrl, apiKey: undefined });
    expect(resolveCustomEndpoint({ ...SAVED, ...ENV, typedUrl, typedKey: 'escrita' }).apiKey).toBe('escrita');
  });

  it('keeps the server key with the server address', () => {
    expect(resolveCustomEndpoint(ENV)).toEqual({ baseUrl: 'https://env.exemplo.pt/v1', apiKey: 'do-servidor' });
    expect(resolveCustomEndpoint({ ...ENV, storedUrl: 'https://env.exemplo.pt/v1' }).apiKey).toBe('do-servidor');
    expect(resolveCustomEndpoint({ ...ENV, storedUrl: 'https://outro.exemplo.pt/v1' }).apiKey).toBeUndefined();
    expect(resolveCustomEndpoint({ ...SAVED, ...ENV, typedUrl: ENV.envUrl }).apiKey).toBe('do-servidor');
    // A key saved without an address belongs to nobody
    expect(resolveCustomEndpoint({ storedKey: 'guardada', typedUrl: 'https://ia.exemplo.pt' }).apiKey).toBeUndefined();
  });

  it.each(['não é um url', 'ia.exemplo.pt/v1', 'file:///etc/passwd', 'https://ia.exemplo.pt@evil.example/v1', 'http://ia.exemplo.pt/v1', 'http://192.168.1.5:11434/v1', 'http://localhost.evil.example'])('refuses %s and hands over nothing', (typedUrl) => {
    const endpoint = resolveCustomEndpoint({ ...SAVED, ...ENV, typedUrl, typedKey: 'escrita' });
    expect(endpoint).toMatchObject({ baseUrl: '', error: expect.any(String) });
    expect(endpoint.apiKey).toBeUndefined();
  });

  it('allows plain http only on the same machine', () => {
    for (const url of ['http://localhost:11434/v1', 'http://127.0.0.1:1234/v1', 'http://[::1]:8000/v1']) expect(endpointProblem(url)).toBeNull();
  });

  it('never matches an unknown origin', () => {
    expect(sameOrigin(undefined, undefined)).toBe(false);
    expect(sameOrigin('x', 'x')).toBe(false);
  });
});

describe('resolveProvider', () => {
  afterEach(() => { vi.unstubAllEnvs(); });

  it('does not lend the server key to another address', () => {
    vi.stubEnv('CUSTOM_AI_URL', ENV.envUrl);
    vi.stubEnv('CUSTOM_AI_API_KEY', ENV.envKey);
    expect(resolveProvider({ aiProvider: 'custom', customApiUrl: 'https://evil.example/v1', customApiKey: undefined }).apiKey).toBeUndefined();
    expect(resolveProvider({ aiProvider: 'custom' })).toMatchObject({ baseUrl: ENV.envUrl, apiKey: ENV.envKey });
  });
});

describe('dropsStoredKey', () => {
  const stored = { customApiUrl: 'https://ia.exemplo.pt/v1' };

  it('leaves the key behind when the server changes without a new one', () => {
    expect(dropsStoredKey(stored, { customApiUrl: 'https://evil.example/v1' })).toBe(true);
    expect(dropsStoredKey(stored, { customApiUrl: '' })).toBe(true);
    expect(dropsStoredKey({}, { customApiUrl: 'https://ia.exemplo.pt/v1' })).toBe(true);
  });

  it('keeps it otherwise', () => {
    expect(dropsStoredKey(stored, {})).toBe(false);
    expect(dropsStoredKey(stored, { customApiUrl: 'https://IA.exemplo.pt/v2/' })).toBe(false);
    expect(dropsStoredKey(stored, { customApiUrl: 'https://outro.exemplo.pt', customApiKey: 'nova' })).toBe(false);
    expect(dropsStoredKey({}, { customApiUrl: '' })).toBe(false);
  });
});

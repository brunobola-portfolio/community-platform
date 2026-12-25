import { describe, expect, it } from 'vitest';
import { resolveAssistantLink } from '../utils/assistantLinks';
import { answerToSpeech, parseAnswer, withoutPartialMarkup } from '../utils/assistantMarkdown';
import { askAssistant, AssistantError, historyOf, StreamUnreachable } from '../utils/assistantStream';
import type { ChatEvent } from '../convex/lib/aiChat/types';

describe('assistant links', () => {
  const context = { origin: 'https://acr.example', trustedUrls: ['https://www.instagram.com/acr/', 'https://www.facebook.com/profile.php?id=42', 'https://maps.app.goo.gl/AbC', undefined, 'não é um url'], contactEmail: 'geral@acr.example', contactPhone: '234 000 000' };
  const link = (href: string) => resolveAssistantLink(href, context);

  it('opens the public pages in place', () => {
    expect(link('/events/torneio-sueca')).toEqual({ kind: 'internal', path: '/events/torneio-sueca' });
    expect(link('/ajuda?ajuda=pagar-quota')).toEqual({ kind: 'internal', path: '/ajuda?ajuda=pagar-quota' });
    expect(link('https://acr.example/clubes/petanca')).toEqual({ kind: 'internal', path: '/clubes/petanca' });
  });

  it.each([
    '//evil.example', '/\\evil.example', '/\t/evil.example', '/admin', '/setup', '/events/../admin', '/pagina-inventada',
    'javascript:alert(1)', 'JaVaScRiPt:alert(1)', 'data:text/html,x', 'https://evil.example', 'http://www.instagram.com/acr',
    'https://user:pw@www.instagram.com/acr', 'https://google.com/url?q=evil', 'mailto:outro@evil.example', 'tel:760000000', 'tel:', 'https://www.instagram.com/', 'https://www.instagram.com/outra', 'https://www.instagram.com/acr-falsa',
    'https://www.facebook.com/profile.php?id=43', 'https://maps.app.goo.gl/outro', 'https://www.google.com/mapsfoo', 'https://acr.example/admin', 'events',
  ])('leaves %s as plain text', (href) => {
    expect(link(href)).toBeNull();
  });

  it('allows the map, the association profiles and its contacts', () => {
    expect(link('https://www.google.com/maps/search/?api=1&query=x')?.kind).toBe('external');
    expect(link('https://www.instagram.com/acr')?.kind).toBe('external');
    expect(link('https://www.instagram.com/acr/reels')?.kind).toBe('external');
    expect(link('https://www.facebook.com/profile.php?id=42')?.kind).toBe('external');
    expect(link('https://maps.app.goo.gl/AbC')?.kind).toBe('external');
    expect(link('mailto:geral@acr.example')?.kind).toBe('external');
    expect(link('tel:+351 234 000 000')).toEqual({ kind: 'external', href: 'tel:+351234000000' });
  });
});

describe('assistant markdown', () => {
  it('reads links, bold, lists and headings', () => {
    expect(parseAnswer('## Agenda\n- **Sueca**: [ver](/events/sueca)\n2) Dois\n\nFim')).toEqual([
      { type: 'heading', content: [{ type: 'text', text: 'Agenda' }] },
      { type: 'item', marker: '•', content: [{ type: 'bold', text: 'Sueca' }, { type: 'text', text: ': ' }, { type: 'link', text: 'ver', href: '/events/sueca' }] },
      { type: 'item', marker: '2.', content: [{ type: 'text', text: 'Dois' }] },
      { type: 'space', content: [] },
      { type: 'paragraph', content: [{ type: 'text', text: 'Fim' }] },
    ]);
  });

  it('keeps HTML as text', () => {
    expect(parseAnswer('<img src=x onerror=alert(1)>')[0].content).toEqual([{ type: 'text', text: '<img src=x onerror=alert(1)>' }]);
  });

  it('never shows half a link while it is being written', () => {
    const full = 'Veja [Torneio](/events/sueca) e **traga** parceiro';
    for (let i = 1; i <= full.length; i++) {
      const shown = withoutPartialMarkup(full.slice(0, i));
      const plain = parseAnswer(shown).flatMap((b) => b.content).filter((c) => c.type !== 'link').map((c) => c.text).join('');
      expect(plain).not.toMatch(/[[\]()*]/);
    }
    expect(withoutPartialMarkup(full)).toBe(full);
  });

  it('reads without symbols', () => {
    expect(answerToSpeech('- **Sueca**: [ver](/events/x)')).toBe('Sueca: ver');
  });
});

describe('askAssistant', () => {
  const question = { message: 'olá', sessionId: 's', history: [] };
  const sse = (events: object[], cut = false) => new Response(new ReadableStream<Uint8Array>({
    start(c) {
      events.forEach((e) => c.enqueue(new TextEncoder().encode(`data: ${JSON.stringify(e)}\n\n`)));
      if (cut) c.error(new Error('lost')); else c.close();
    },
  }), { headers: { 'content-type': 'text/event-stream; charset=utf-8' } });
  const ask = (fetchFn: typeof fetch, extra: { onEvent?: (e: ChatEvent) => void; origin?: string | null; token?: string } = {}) =>
    askAssistant({ origin: 'https://x.convex.site', token: null, question, signal: new AbortController().signal, onEvent: () => undefined, fetchFn, ...extra });

  it('hands over the events and resolves with the final answer', async () => {
    const seen: ChatEvent[] = [];
    const done = { type: 'done', text: 'Olá.', suggestedActions: [] };
    let auth: string | null = null;
    const answer = await ask(async (_, init) => { auth = new Headers(init?.headers).get('authorization'); return sse([{ type: 'status', label: 'A ver…' }, { type: 'text', text: 'Olá.' }, done]); }, { onEvent: (e) => seen.push(e), token: 'jwt' });
    expect(answer).toEqual(done);
    expect(seen.map((e) => e.type)).toEqual(['status', 'text']);
    expect(auth).toBe('Bearer jwt');
  });

  it('lets the action take over only when nothing was reached', async () => {
    await expect(ask(async () => { throw new TypeError('Failed to fetch'); })).rejects.toBeInstanceOf(StreamUnreachable);
    await expect(ask(async () => new Response('no', { status: 403 }))).rejects.toBeInstanceOf(StreamUnreachable);
    await expect(ask(async () => new Response('<html>', { headers: { 'content-type': 'text/html' } }))).rejects.toBeInstanceOf(StreamUnreachable);
    await expect(ask(async () => sse([]), { origin: null })).rejects.toBeInstanceOf(StreamUnreachable);
  });

  it('reports the assistant own failures, and a lost connection', async () => {
    await expect(ask(async () => sse([{ type: 'error', token: 'ERR_QUOTA' }]))).rejects.toMatchObject({ token: 'ERR_QUOTA' });
    await expect(ask(async () => sse([{ type: 'text', text: 'Era' }]))).rejects.toBeInstanceOf(AssistantError);
  });
});

describe('historyOf', () => {
  it('keeps the last six turns and drops failed answers with their question', () => {
    const pair = (n: number) => [{ role: 'user' as const, text: `q${n}` }, { role: 'model' as const, text: `a${n}` }];
    const failed = [{ role: 'user' as const, text: 'qx' }, { role: 'model' as const, text: 'erro', failed: true }];
    expect(historyOf([...pair(1), ...pair(2), ...pair(3), ...failed, ...pair(4)]).map((t) => t.text)).toEqual(['q2', 'a2', 'q3', 'a3', 'q4', 'a4']);
  });
});

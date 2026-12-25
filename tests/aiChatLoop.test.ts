import { describe, expect, it, vi } from 'vitest';
import { MAX_TOOL_ROUNDS, runConversation, type LoopInput } from '../convex/lib/aiChat/loop';
import { ProviderError } from '../convex/lib/aiChat/errors';
import type { CompletionRequest } from '../convex/lib/aiChat/request';
import type { Candidate, ChatEvent, Completion } from '../convex/lib/aiChat/types';

const model = (name: string): Candidate => ({ kind: 'openrouter', baseUrl: 'x', model: name });
const says = (text: string): Completion => ({ text, toolCalls: [] });
const asks = (name = 'procurar_eventos', text = ''): Completion => ({ text, toolCalls: [{ id: 'c1', name, arguments: '{}' }] });

type Reply = Completion | Error | ((request: CompletionRequest) => Completion);

/** Runs the loop against a fake provider that answers from a script. */
function play(script: Reply[], over: Partial<LoopInput> = {}) {
  const events: ChatEvent[] = [];
  const requests: { model: string; request: CompletionRequest }[] = [];
  const execute = vi.fn(async () => '{"eventos":[]}');
  const run = runConversation({
    candidates: [model('um'), model('dois'), model('tres')],
    messages: [{ role: 'user', content: 'pergunta' }],
    tools: [],
    execute,
    emit: (e) => events.push(e),
    complete: async (candidate, request) => {
      requests.push({ model: candidate.model, request: { ...request, messages: [...request.messages] } });
      const next = script.shift();
      if (!next) throw new Error('script ended');
      if (next instanceof Error) throw next;
      const reply = typeof next === 'function' ? next(request) : next;
      if (reply.text) request.onText?.(reply.text);
      return reply;
    },
    ...over,
  });
  return { run, events, requests, execute };
}

describe('runConversation', () => {
  it('answers in one request when no lookup is needed', async () => {
    const { run, requests, events } = play([says('Abre às 9h.')]);
    expect(await run).toMatchObject({ text: 'Abre às 9h.', model: 'um', toolsUsed: [], truncated: false });
    expect(requests).toHaveLength(1);
    expect(events).toEqual([{ type: 'text', text: 'Abre às 9h.' }]);
  });

  it('runs the lookup, says so, and hands the result back', async () => {
    const { run, requests, events } = play([asks('procurar_eventos', 'Vou ver.'), says('É sábado.')]);
    expect(await run).toMatchObject({ text: 'É sábado.', toolsUsed: ['procurar_eventos'] });
    expect(events.map((e) => e.type)).toEqual(['text', 'reset', 'status', 'text']);
    expect(events[2]).toEqual({ type: 'status', label: 'A ver a agenda…' });
    expect(requests[1].request.messages.slice(-1)).toEqual([{ role: 'tool', toolCallId: 'c1', content: '{"eventos":[]}' }]);
  });

  it('stops looking things up after three rounds', async () => {
    const { run, requests, execute } = play([asks(), asks(), asks(), says('Pronto.')]);
    expect((await run).text).toBe('Pronto.');
    expect(execute).toHaveBeenCalledTimes(MAX_TOOL_ROUNDS);
    expect(requests.map((r) => r.request.toolChoice)).toEqual(['auto', 'auto', 'auto', 'none']);
  });

  it('keeps answering when a lookup breaks', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const { run, requests } = play([asks(), says('Não consegui consultar a agenda.')], { execute: async () => { throw new Error('db'); } });
    expect((await run).text).toContain('agenda');
    expect(JSON.stringify(requests[1].request.messages)).not.toContain('db');
  });

  it('moves to the next model and stays there', async () => {
    const { run, requests } = play([new ProviderError('timeout'), asks(), says('Olá.')]);
    expect((await run).model).toBe('dois');
    expect(requests.map((r) => r.model)).toEqual(['um', 'dois', 'dois']);
  });

  it('treats an empty reply as a failure', async () => {
    const { run } = play([says('  '), says('Olá.')]);
    expect(await run).toMatchObject({ text: 'Olá.', model: 'dois' });
  });

  it('clears half an answer before another model starts over', async () => {
    const half = (request: CompletionRequest): Completion => { request.onText?.('Era uma'); throw new ProviderError('HTTP 502', 502); };
    const { run, events } = play([half, says('Resposta inteira.')]);
    expect((await run).text).toBe('Resposta inteira.');
    expect(events.map((e) => e.type)).toEqual(['text', 'reset', 'text']);
  });

  it('keeps half an answer when nobody else can finish it', async () => {
    const half = (request: CompletionRequest): Completion => { request.onText?.('O torneio é'); throw new ProviderError('HTTP 502', 502); };
    const { run } = play([half], { candidates: [model('um')] });
    expect(await run).toMatchObject({ text: 'O torneio é', truncated: true });
  });

  it('reports the last error when every model fails', async () => {
    const { run } = play([new Error('a'), new Error('b'), new ProviderError('HTTP 429', 429)]);
    await expect(run).rejects.toThrow('429');
  });

  it('gives up honestly when the time is over', async () => {
    let clock = 0;
    const slow = (ms: number, error: Error) => (): Completion => { clock += ms; throw error; };
    const { run, requests } = play([slow(12_000, new Error('timeout')), slow(11_000, new Error('timeout'))], { now: () => clock });
    expect(await run).toMatchObject({ text: '', timedOut: true });
    expect(requests).toHaveLength(2);
  });

  it('answers without another lookup when little time is left', async () => {
    let clock = 0;
    const { run, requests } = play([() => { clock += 20_000; return asks(); }, says('Do que sei…')], { now: () => clock });
    expect((await run).text).toBe('Do que sei…');
    expect(requests[1].request.toolChoice).toBe('none');
  });

  it('does not ask another model after the visitor stops', async () => {
    const stop = new AbortController();
    const { run, requests } = play([() => { stop.abort(); throw new Error('aborted'); }], { signal: stop.signal });
    await expect(run).rejects.toThrow(/stopped/);
    expect(requests).toHaveLength(1);
  });
});

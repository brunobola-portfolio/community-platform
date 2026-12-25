import { readSse } from '../convex/lib/aiChat/sse';
import type { ChatEvent } from '../convex/lib/aiChat/types';

/**
 * Browser side of POST /assistant/chat (convex/aiStream.ts). Two kinds of
 * failure matter to the caller: the route was never reached, so the plain action
 * may still answer; or the assistant itself failed, and asking again would only
 * make the visitor wait and spend twice.
 */

/** No answer had started: blocked by a proxy, an origin the server refuses, an expired session. */
export class StreamUnreachable extends Error {}

/** The assistant answered with one of the stable ERR_* tokens. */
export class AssistantError extends Error {
  constructor(readonly token: string) {
    super(token);
  }
}

export interface AssistantQuestion {
  message: string;
  sessionId: string;
  history: { role: 'user' | 'model'; text: string }[];
}

export type FinalAnswer = Extract<ChatEvent, { type: 'done' }>;

interface AskOptions {
  origin: string | null;
  /** Session of a signed-in member; the visitor is anonymous without it. */
  token: string | null;
  question: AssistantQuestion;
  signal: AbortSignal;
  onEvent: (event: ChatEvent) => void;
  fetchFn?: typeof fetch;
}

/** The server answers the headers at once and always finishes within its own 25 s. */
const HEADERS_MS = 8_000;
const TOTAL_MS = 40_000;

/** Aborts with the visitor's stop button or when the time is over, whichever comes first. */
function limited(signal: AbortSignal) {
  const controller = new AbortController();
  const abort = () => controller.abort();
  if (signal.aborted) abort();
  signal.addEventListener('abort', abort);
  let timer = setTimeout(abort, HEADERS_MS);
  return {
    signal: controller.signal,
    extend() { clearTimeout(timer); timer = setTimeout(abort, TOTAL_MS); },
    clear() { clearTimeout(timer); signal.removeEventListener('abort', abort); },
  };
}

async function open(o: AskOptions, signal: AbortSignal): Promise<ReadableStream<Uint8Array>> {
  if (!o.origin) throw new StreamUnreachable('no HTTP origin');
  let response: Response;
  try {
    response = await (o.fetchFn ?? fetch)(`${o.origin}/assistant/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(o.token ? { Authorization: `Bearer ${o.token}` } : {}) },
      body: JSON.stringify(o.question),
      signal,
    });
  } catch (error) {
    throw new StreamUnreachable(error instanceof Error ? error.message : 'network');
  }
  const streaming = response.headers.get('content-type')?.includes('text/event-stream');
  if (!response.ok || !response.body || !streaming) throw new StreamUnreachable(`HTTP ${response.status}`);
  return response.body;
}

/** Resolves with the final answer; every event before it goes to `onEvent`. */
export async function askAssistant(o: AskOptions): Promise<FinalAnswer> {
  const limit = limited(o.signal);
  let final: FinalAnswer | undefined;
  let failure: string | undefined;
  let started = false;
  try {
    const body = await open(o, limit.signal);
    limit.extend();
    await readSse(body, (data) => {
      const event = JSON.parse(data) as ChatEvent;
      started = true;
      if (event.type === 'done') final = event;
      else if (event.type === 'error') failure = event.token;
      else o.onEvent(event);
    });
  } catch (error) {
    if (error instanceof StreamUnreachable) throw error;
    // The connection dropped mid-answer. Nothing seen yet means the action can still try
    if (!final && !failure) throw started ? new AssistantError('ERR_UNAVAILABLE') : new StreamUnreachable('connection lost');
  } finally {
    limit.clear();
  }
  if (failure) throw new AssistantError(failure);
  if (!final) throw started ? new AssistantError('ERR_UNAVAILABLE') : new StreamUnreachable('empty stream');
  return final;
}

interface Turn { role: 'user' | 'model'; text: string; failed?: boolean }

const HISTORY_TURNS = 6;

/** The last answered questions, for context. A failed one goes with its question, or the next answer would look like its reply. */
export function historyOf(turns: Turn[]): AssistantQuestion['history'] {
  const answered = turns.filter((turn, i) => {
    if (turn.role === 'model') return !turn.failed;
    const reply = turns[i + 1];
    return reply?.role === 'model' && !reply.failed;
  });
  return answered.slice(-HISTORY_TURNS).map(({ role, text }) => ({ role, text }));
}

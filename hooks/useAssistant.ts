import { useCallback, useEffect, useRef, useState } from 'react';
import { useAuthToken } from '@convex-dev/auth/react';
import { useAction } from 'convex/react';
import { api } from '../convex/_generated/api';
import { assistantErrorMessage, STOPPED_TEXT } from '../components/ai/assistantCopy';
import { askAssistant, historyOf, StreamUnreachable, type AssistantQuestion, type FinalAnswer } from '../utils/assistantStream';
import { convexSiteOrigin } from '../utils/convexSite';
import { sanitizeText } from '../utils/security';
import { getSessionId } from '../utils/session';
import type { ChatMessageData } from '../components/ai/ChatMessage';
import type { ChatEvent } from '../convex/lib/aiChat/types';

const MAX_MESSAGE_CHARS = 2000;
const HTTP_ORIGIN = convexSiteOrigin(import.meta.env as unknown as Record<string, string | undefined>);

/** The answer being written: what is on screen so far, or what the assistant is looking up. */
export interface AssistantDraft { text: string; status: string | null }

type Answer = Pick<FinalAnswer, 'text' | 'suggestedActions' | 'truncated'>;

/** An action cannot be cancelled; the visitor who pressed stop should not wait for it either. */
function untilStopped<T>(work: Promise<T>, signal: AbortSignal): Promise<T> {
  return new Promise((resolve, reject) => {
    signal.addEventListener('abort', () => reject(new Error('stopped')), { once: true });
    work.then(resolve, reject);
  });
}

/** Folds the stream into the draft shown on screen. */
function draftWriter(setDraft: (draft: AssistantDraft) => void) {
  let text = '';
  return {
    onEvent(event: ChatEvent) {
      if (event.type === 'text') text += event.text;
      if (event.type === 'reset') text = '';
      setDraft({ text, status: event.type === 'status' ? event.label : null });
    },
    written: () => text.trim(),
  };
}

/**
 * Conversation with the assistant: streams each answer, falls back to the plain
 * action when the streaming route cannot be reached, and can be stopped, retried
 * or cleared at any moment.
 */
export function useAssistant() {
  const token = useAuthToken();
  const chatAction = useAction(api.ai.chat);
  const [conversation, setConversation] = useState<ChatMessageData[]>([]);
  const [draft, setDraft] = useState<AssistantDraft | null>(null);
  const running = useRef<AbortController | null>(null);

  useEffect(() => () => running.current?.abort(), []);

  const ask = async (question: AssistantQuestion, signal: AbortSignal, onEvent: (event: ChatEvent) => void): Promise<Answer> => {
    try {
      return await askAssistant({ origin: HTTP_ORIGIN, token, question, signal, onEvent });
    } catch (error) {
      if (signal.aborted || !(error instanceof StreamUnreachable)) throw error;
      return await untilStopped(chatAction(question), signal);
    }
  };

  const run = async (message: string, before: ChatMessageData[]) => {
    const controller = new AbortController();
    running.current = controller;
    setConversation([...before, { role: 'user', text: message }]);
    setDraft({ text: '', status: null });
    const writer = draftWriter((next) => { if (running.current === controller) setDraft(next); });
    let turn: ChatMessageData;
    try {
      const { text, suggestedActions, truncated } = await ask({ message, sessionId: getSessionId(), history: historyOf(before) }, controller.signal, writer.onEvent);
      turn = { role: 'model', text, suggestedActions, incomplete: truncated };
    } catch (error) {
      const written = writer.written();
      if (controller.signal.aborted) turn = { role: 'model', text: written || STOPPED_TEXT, incomplete: true, failed: !written };
      else {
        console.warn('Assistant failed:', error instanceof Error ? error.message : error);
        turn = { role: 'model', text: assistantErrorMessage(error), isError: true, failed: true };
      }
    }
    // Cleared meanwhile: there is no conversation left to add to
    if (running.current !== controller) return;
    running.current = null;
    setConversation((turns) => [...turns, turn]);
    setDraft(null);
  };

  const send = (raw: string) => {
    const message = sanitizeText(raw.trim()).slice(0, MAX_MESSAGE_CHARS);
    if (message && !running.current) void run(message, conversation);
  };

  const retry = () => {
    const at = conversation.map((turn) => turn.role).lastIndexOf('user');
    if (at >= 0 && !running.current) void run(conversation[at].text, conversation.slice(0, at));
  };

  const stop = useCallback(() => running.current?.abort(), []);

  const clear = () => {
    running.current?.abort();
    running.current = null;
    setConversation([]);
    setDraft(null);
  };

  return { conversation, draft, send, stop, retry, clear };
}

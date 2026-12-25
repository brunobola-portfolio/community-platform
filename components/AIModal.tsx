/**
 * Docked assistant panel. The conversation lives in hooks/useAssistant.ts; the
 * header, the turns and the composer in components/ai/.
 */

import React, { useEffect, useRef, useState } from 'react';
import { useAction, useQuery } from 'convex/react';
import { useNavigate } from 'react-router-dom';
import { api } from '../convex/_generated/api';
import { useData } from '../context/DataContext';
import { useToast } from '../context/ToastContext';
import { useAssistant } from '../hooks/useAssistant';
import { useFocusTrap } from '../hooks/useFocusTrap';
import { answerToSpeech } from '../utils/assistantMarkdown';
import { playBase64Audio } from '../utils/audio';
import { getSessionId } from '../utils/session';
import { AssistantComposer } from './ai/AssistantComposer';
import { AssistantHeader } from './ai/AssistantHeader';
import { ChatMessage, DraftMessage, type ChatMessageData } from './ai/ChatMessage';
import { welcomeText } from './ai/assistantCopy';

interface AIModalProps {
  isOpen: boolean;
  onClose: () => void;
  /** Question handed off from another surface (hero search); auto-sent on open. */
  initialQuery?: string;
  /** Notifies the owner that initialQuery was sent, so it can clear the pending state. */
  onInitialQueryConsumed?: () => void;
  /**
   * Where a suggested link goes. The backoffice test opens pages in a new tab
   * instead of leaving the settings with unsaved changes.
   */
  onNavigatePath?: (path: string) => void;
}

const HOUR_MS = 3_600_000;
/** Closer than this to the end counts as reading the newest text. */
const PINNED_PX = 120;

/** Questions this site can answer today. The hour is enough: a fresh timestamp per render would re-run the query. */
function useStarters(isOpen: boolean) {
  const [now] = useState(() => Math.floor(Date.now() / HOUR_MS) * HOUR_MS);
  return useQuery(api.ai.starters, isOpen ? { now } : 'skip') ?? [];
}

/** Follows the text as it arrives, unless the visitor scrolled up to read something. */
function useFollowEnd(isOpen: boolean, turns: number, writing: string | undefined) {
  const logRef = useRef<HTMLDivElement>(null);
  const pinned = useRef(true);
  useEffect(() => { pinned.current = true; }, [turns]);
  useEffect(() => {
    const log = logRef.current;
    if (log && pinned.current) log.scrollTop = log.scrollHeight;
  }, [isOpen, turns, writing]);
  const onScroll = () => {
    const log = logRef.current;
    if (log) pinned.current = log.scrollHeight - log.scrollTop - log.clientHeight < PINNED_PX;
  };
  return { logRef, onScroll };
}

function useReadAloud() {
  const { showToast } = useToast();
  const tts = useAction(api.aiMedia.tts);
  const [speaking, setSpeaking] = useState<number | null>(null);
  const speak = async (text: string, index: number) => {
    setSpeaking(index);
    try {
      const result = await tts({ text: answerToSpeech(text), sessionId: getSessionId() });
      await playBase64Audio(result.audioBase64);
    } catch (e) {
      console.error('TTS Error:', e);
      showToast('Não foi possível ler a resposta em voz alta. Tente novamente dentro de momentos.', 'error');
    } finally {
      setSpeaking(null);
    }
  };
  return { speaking, speak };
}

/**
 * What a screen reader hears: that it is working, then the whole answer once.
 * Marking the log itself as live would read every few words as they arrive.
 */
function announcement(draft: { status: string | null } | null, last: ChatMessageData | undefined): string {
  if (draft) return draft.status ?? 'A preparar a resposta…';
  return last?.role === 'model' ? answerToSpeech(last.text) : '';
}

export const AIModal: React.FC<AIModalProps> = ({ isOpen, onClose, initialQuery, onInitialQueryConsumed, onNavigatePath }) => {
  const navigate = useNavigate();
  const { settings } = useData();
  const { conversation, draft, send, stop, retry, clear } = useAssistant();
  const { speaking, speak } = useReadAloud();
  const starters = useStarters(isOpen);
  const dialogRef = useRef<HTMLElement>(null);
  useFocusTrap(dialogRef, isOpen);
  const { logRef, onScroll } = useFollowEnd(isOpen, conversation.length, draft ? `${draft.status}${draft.text}` : undefined);
  const busy = draft !== null;
  const title = `Assistente ${settings.siteName}`;
  // Derived on every render, so a siteName that arrives after the first paint is used
  const messages: ChatMessageData[] = [{ role: 'model', text: welcomeText(settings.siteName), suggestedActions: starters }, ...conversation];

  const goTo = (path: string) => {
    if (onNavigatePath) { onNavigatePath(path); return; }
    navigate(path);
    onClose();
  };

  // Auto-send a question handed off from another surface; `busy` in the deps
  // queues it until any answer on its way settles
  const sentQueryRef = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (!initialQuery) { sentQueryRef.current = undefined; return; }
    // Mounting already open with a question runs this twice in development; one send is enough
    if (!isOpen || busy || sentQueryRef.current === initialQuery) return;
    sentQueryRef.current = initialQuery;
    onInitialQueryConsumed?.();
    send(initialQuery);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, initialQuery, busy]);

  // Escape closes the chat, matching the behavior of every other modal
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-100 flex items-end justify-center sm:justify-end p-0 sm:p-5 lg:p-6 pointer-events-none">
      <div
        className="absolute inset-0 bg-slate-900/50 backdrop-blur-xs sm:bg-transparent sm:backdrop-blur-none dark:bg-black/60 dark:sm:bg-transparent pointer-events-auto"
        onClick={onClose}
      />
      <section
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="relative pointer-events-auto focus:outline-hidden flex w-full flex-col overflow-hidden rounded-t-[1.75rem] bg-white shadow-[0_32px_80px_-24px_rgba(2,6,23,0.65)] ring-1 ring-slate-900/10 animate-fade-in-up sm:w-[420px] sm:rounded-[1.75rem] dark:bg-dark-surface dark:ring-white/10 h-[86dvh] sm:h-[min(640px,calc(100dvh-6rem))]"
      >
        <AssistantHeader title={title} canClear={conversation.length > 0} onClear={clear} onClose={onClose} />
        <div
          ref={logRef}
          onScroll={onScroll}
          className="custom-scrollbar flex-1 space-y-5 overflow-y-auto overscroll-contain bg-linear-to-b from-slate-50 to-white px-4 py-5 dark:from-dark-bg dark:to-dark-surface"
        >
          {messages.map((message, i) => (
            <ChatMessage
              key={i}
              message={message}
              isLast={!busy && i === messages.length - 1}
              isSpeaking={speaking === i}
              speechBusy={speaking !== null}
              onSpeak={() => void speak(message.text, i)}
              onNavigate={goTo}
              onAsk={send}
              onRetry={retry}
            />
          ))}
          {draft && <DraftMessage draft={draft} onNavigate={goTo} />}
        </div>
        <p className="sr-only" aria-live="polite">{announcement(draft, conversation.at(-1))}</p>
        <AssistantComposer busy={busy} onSend={send} onStop={stop} />
      </section>
    </div>
  );
};

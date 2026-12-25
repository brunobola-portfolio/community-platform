import React from 'react';
import { ArrowUpRight, CloudOff, RotateCcw, Sparkles, Volume2 } from 'lucide-react';
import { cn } from '../../utils/cn';
import { withoutPartialMarkup } from '../../utils/assistantMarkdown';
import { AssistantText } from './AssistantText';
import type { AssistantDraft } from '../../hooks/useAssistant';

export interface ChatMessageData {
  role: 'user' | 'model';
  text: string;
  suggestedActions?: Array<{ label: string; action: string }>;
  isError?: boolean;
  /** Stopped by the visitor or cut short by the server. */
  incomplete?: boolean;
  /** No answer came out of it, so it is not context for the next question. */
  failed?: boolean;
}

interface ChatMessageProps {
  message: ChatMessageData;
  /** Suggestions and retry only make sense on the last turn. */
  isLast: boolean;
  isSpeaking: boolean;
  speechBusy: boolean;
  onSpeak: () => void;
  onNavigate: (path: string) => void;
  onAsk: (question: string) => void;
  onRetry: () => void;
}

const BUBBLE = 'w-fit max-w-full rounded-2xl rounded-tl-sm px-4 py-3 text-sm leading-relaxed shadow-xs ring-1';
const ANSWER = 'bg-white text-slate-700 ring-slate-900/6 dark:bg-white/5 dark:text-slate-200 dark:ring-white/10';
const FOCUS = 'focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand-500';
const CHIP = cn(
  'group flex min-h-11 items-center gap-1.5 rounded-full bg-white px-4 py-1.5 text-left text-xs font-medium text-slate-600 ring-1 ring-slate-900/10 transition-all hover:bg-brand-600/5 hover:text-brand-700 hover:ring-brand-500/40 sm:min-h-9 dark:bg-white/4 dark:text-slate-300 dark:ring-white/10 dark:hover:bg-brand-500/10 dark:hover:text-brand-200',
  FOCUS,
);

const AssistantAvatar: React.FC = () => (
  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-brand-600/10 ring-1 ring-brand-600/20 dark:bg-brand-500/15 dark:ring-brand-500/25">
    <Sparkles size={15} className="text-brand-700 dark:text-brand-400" aria-hidden="true" />
  </div>
);

const Dots: React.FC = () => (
  <span className="flex items-center gap-1.5" aria-hidden="true">
    <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-brand-500" />
    <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-brand-500 [animation-delay:150ms]" />
    <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-brand-500 [animation-delay:300ms]" />
  </span>
);

/** The answer while it is being written, or what is being looked up before it. */
export const DraftMessage: React.FC<{ draft: AssistantDraft; onNavigate: (path: string) => void }> = ({ draft, onNavigate }) => {
  const text = withoutPartialMarkup(draft.text);
  return (
    <div className="flex gap-3">
      <AssistantAvatar />
      <div className={cn(BUBBLE, ANSWER)}>
        {text.trim()
          ? <AssistantText text={text} onNavigate={onNavigate} />
          : <span className="flex min-h-5 items-center gap-2.5"><Dots />{draft.status}</span>}
      </div>
    </div>
  );
};

const Suggestions: React.FC<Pick<ChatMessageProps, 'onNavigate' | 'onAsk'> & { actions: NonNullable<ChatMessageData['suggestedActions']> }> = ({ actions, onNavigate, onAsk }) => (
  <div className="flex flex-wrap gap-2 pt-1">
    {actions.map(({ label, action }) => {
      const isRoute = action.startsWith('/');
      return (
        <button key={action} type="button" onClick={() => (isRoute ? onNavigate(action) : onAsk(action))} className={CHIP}>
          {label}
          {isRoute && <ArrowUpRight size={12} aria-hidden="true" className="text-slate-400 transition-colors group-hover:text-brand-500" />}
        </button>
      );
    })}
  </div>
);

const AnswerBubble: React.FC<Pick<ChatMessageProps, 'message' | 'onNavigate'>> = ({ message, onNavigate }) => (
  <div className={cn(BUBBLE, message.isError ? 'bg-amber-500/10 text-amber-800 ring-amber-500/25 dark:text-amber-200' : ANSWER)}>
    {message.isError && (
      <span className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-amber-700 dark:text-amber-400">
        <CloudOff size={13} aria-hidden="true" className="shrink-0" /> Sem resposta
      </span>
    )}
    <AssistantText text={message.incomplete ? withoutPartialMarkup(message.text) : message.text} onNavigate={onNavigate} />
    {message.incomplete && !message.failed && <span className="mt-2 block text-xs text-slate-500 dark:text-slate-400">A resposta ficou incompleta.</span>}
  </div>
);

/** One turn of the conversation: bubble, read-aloud, retry and follow-up suggestions. */
export const ChatMessage: React.FC<ChatMessageProps> = ({ message, isLast, isSpeaking, speechBusy, onSpeak, onNavigate, onAsk, onRetry }) => {
  if (message.role === 'user') {
    return (
      <div className="flex justify-end pl-8">
        <div className="rounded-2xl rounded-br-sm bg-linear-to-br from-brand-600 to-brand-700 px-4 py-2.5 text-sm leading-relaxed text-white shadow-[0_8px_20px_-10px_rgb(var(--brand-600)/0.9)] wrap-anywhere">
          {message.text}
        </div>
      </div>
    );
  }

  const suggestions = isLast ? message.suggestedActions : undefined;
  return (
    <div className="flex gap-3">
      <AssistantAvatar />
      <div className="min-w-0 flex-1 space-y-2">
        <AnswerBubble message={message} onNavigate={onNavigate} />
        <div className="flex flex-wrap gap-2 empty:hidden">
          {!message.failed && (
            <button
              type="button"
              onClick={onSpeak}
              disabled={speechBusy}
              aria-label={isSpeaking ? 'A ler a resposta' : 'Ouvir resposta'}
              className={cn('flex min-h-11 items-center gap-1.5 rounded-lg px-2 text-xs font-medium text-slate-600 transition-colors hover:text-brand-700 disabled:opacity-50 sm:min-h-8 dark:text-slate-400 dark:hover:text-brand-400', FOCUS)}
            >
              <Volume2 size={14} aria-hidden="true" className={isSpeaking ? 'animate-pulse text-brand-500' : ''} />
              {isSpeaking ? 'A ler…' : 'Ouvir'}
            </button>
          )}
          {isLast && (message.isError || message.incomplete) && (
            <button type="button" onClick={onRetry} className={CHIP}>
              <RotateCcw size={13} aria-hidden="true" /> Tentar de novo
            </button>
          )}
        </div>
        {suggestions && suggestions.length > 0 && <Suggestions actions={suggestions} onNavigate={onNavigate} onAsk={onAsk} />}
      </div>
    </div>
  );
};

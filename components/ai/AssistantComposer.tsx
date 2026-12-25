import React, { useEffect, useRef, useState } from 'react';
import { Mic, Send, Square } from 'lucide-react';
import { useSpeechRecognition } from '../../hooks/useSpeechRecognition';
import { cn } from '../../utils/cn';

interface AssistantComposerProps {
  busy: boolean;
  onSend: (text: string) => void;
  onStop: () => void;
}

const ROUND = 'flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition-all active:scale-95 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand-500';
const PRIMARY = 'bg-brand-700 text-white hover:bg-brand-800 disabled:cursor-not-allowed disabled:opacity-40 focus-visible:ring-offset-2 focus-visible:ring-offset-white dark:focus-visible:ring-offset-dark-surface';

/** Text box, dictation, and a send button that becomes a stop button while an answer is on its way. */
export const AssistantComposer: React.FC<AssistantComposerProps> = ({ busy, onSend, onStop }) => {
  const [text, setText] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const voice = useSpeechRecognition({ onFinal: onSend });

  // Desktop only; on touch it would raise the keyboard over the conversation
  // before the visitor has read anything
  useEffect(() => {
    if (window.matchMedia('(min-width: 640px)').matches) inputRef.current?.focus();
  }, []);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (busy || voice.isListening || !text.trim()) return;
    onSend(text);
    setText('');
  };

  return (
    <div className="shrink-0 border-t border-slate-900/6 bg-white px-4 pb-3 pt-3 dark:border-white/10 dark:bg-dark-surface">
      {voice.error && <p className="mb-2 px-1 text-xs text-red-600 dark:text-red-400" role="alert">{voice.error}</p>}
      <form
        onSubmit={submit}
        className={cn(
          'flex items-center gap-1.5 rounded-2xl border bg-slate-900/3 p-1.5 transition-all focus-within:border-brand-500/60 focus-within:ring-2 focus-within:ring-brand-500/20 dark:bg-black/30',
          voice.isListening ? 'border-red-500/50' : 'border-slate-900/10 dark:border-white/10',
        )}
      >
        <input
          ref={inputRef}
          aria-label="Pergunta ao assistente"
          // 16 px on phones: iOS zooms into smaller fields
          className="min-w-0 flex-1 bg-transparent px-3 py-2 text-base text-slate-900 outline-hidden placeholder:text-slate-500 sm:text-sm dark:text-white dark:placeholder:text-slate-400"
          placeholder={voice.isListening ? 'A ouvir… fale agora' : 'Escreva a sua pergunta'}
          maxLength={2000}
          value={voice.isListening ? voice.interimTranscript || text : text}
          onChange={(e) => setText(e.target.value)}
          readOnly={voice.isListening}
        />
        {voice.isSupported && (
          <button
            type="button"
            onClick={voice.toggle}
            disabled={busy}
            aria-label={voice.isListening ? 'Parar de ouvir' : 'Perguntar por voz'}
            aria-pressed={voice.isListening}
            title={voice.isListening ? 'Parar de ouvir' : 'Perguntar por voz'}
            className={cn(ROUND, 'disabled:opacity-40', voice.isListening
              ? 'bg-red-500/15 text-red-500'
              : 'text-slate-600 hover:bg-slate-900/5 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-white')}
          >
            <Mic size={18} aria-hidden="true" className={voice.isListening ? 'animate-pulse' : ''} />
          </button>
        )}
        {/* Keys keep the two buttons apart, so a second click on "send" never lands on "stop" */}
        {busy ? (
          <button key="stop" type="button" onClick={onStop} aria-label="Parar resposta" title="Parar resposta" className={cn(ROUND, PRIMARY)}>
            <Square size={15} fill="currentColor" aria-hidden="true" />
          </button>
        ) : (
          <button key="send" type="submit" disabled={voice.isListening || !text.trim()} aria-label="Enviar pergunta" title="Enviar pergunta" className={cn(ROUND, PRIMARY)}>
            <Send size={17} aria-hidden="true" />
          </button>
        )}
      </form>
      <p className="mt-2 text-center text-xs leading-relaxed text-slate-600 dark:text-slate-400">Respostas geradas por IA. Confirme datas e valores importantes.</p>
    </div>
  );
};

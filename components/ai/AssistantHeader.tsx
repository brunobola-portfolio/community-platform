import React from 'react';
import { Sparkles, Trash2, X } from 'lucide-react';

interface AssistantHeaderProps {
  title: string;
  canClear: boolean;
  onClear: () => void;
  onClose: () => void;
}

const BUTTON = 'flex h-11 w-11 items-center justify-center rounded-xl text-white/70 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-white/60';

export const AssistantHeader: React.FC<AssistantHeaderProps> = ({ title, canClear, onClear, onClose }) => (
  <header className="relative shrink-0 overflow-hidden bg-linear-to-br from-brand-700 via-brand-800 to-brand-950 py-3 pl-5 pr-3">
    <span className="pointer-events-none absolute -right-8 -top-16 h-40 w-40 rounded-full bg-brand-500/30 blur-3xl" aria-hidden="true" />
    <div className="relative flex items-center gap-3">
      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white/10 ring-1 ring-white/20">
        <Sparkles size={19} className="text-white" aria-hidden="true" />
      </div>
      <div className="min-w-0">
        <h2 className="truncate font-serif text-base font-bold leading-tight text-white">{title}</h2>
        <p className="mt-0.5 truncate text-xs text-white/70">Responde com os dados do site</p>
      </div>
      <div className="ml-auto flex shrink-0 items-center">
        {canClear && (
          <button type="button" onClick={onClear} aria-label="Limpar conversa" title="Limpar conversa" className={BUTTON}>
            <Trash2 size={17} aria-hidden="true" />
          </button>
        )}
        <button type="button" onClick={onClose} aria-label="Fechar" title="Fechar" className={BUTTON}>
          <X size={19} aria-hidden="true" />
        </button>
      </div>
    </div>
  </header>
);

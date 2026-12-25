import React from 'react';
import { CheckCircle2, Eye, Zap } from 'lucide-react';
import type { Registration } from '../../../types';
import { Panel } from './Panel';

interface PendingPanelProps {
    pending: Registration[];
    eventTitles: Map<string, string>;
    onView: (registration: Registration) => void;
}

/** Registrations waiting for a yes or no. */
export const PendingPanel: React.FC<PendingPanelProps> = ({ pending, eventTitles, onView }) => (
    <Panel icon={<Zap size={18} className="text-amber-400" aria-hidden="true" />} title="Por tratar">
        {pending.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-white/10 bg-white/2 p-8 text-center">
                <CheckCircle2 size={32} className="mb-2 text-green-500 opacity-50" aria-hidden="true" />
                <p className="text-sm text-slate-400">Tudo em dia. Não há inscrições por confirmar.</p>
            </div>
        ) : (
            <ul className="space-y-3">
                {pending.map(registration => (
                    <li key={registration.id}>
                        <button
                            type="button"
                            onClick={() => onView(registration)}
                            className="flex w-full items-center justify-between gap-3 rounded-xl border border-white/5 bg-black/20 p-4 text-left hover:bg-black/30 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-500"
                        >
                            <span className="min-w-0">
                                <span className="block truncate text-sm font-medium text-white">{registration.name ?? 'Participante'}</span>
                                <span className="block truncate text-xs text-slate-400">{eventTitles.get(registration.eventId) ?? 'Inscrição por confirmar'}</span>
                            </span>
                            <span className="flex shrink-0 items-center gap-1 text-xs text-brand-400">Ver <Eye size={12} aria-hidden="true" /></span>
                        </button>
                    </li>
                ))}
            </ul>
        )}
    </Panel>
);

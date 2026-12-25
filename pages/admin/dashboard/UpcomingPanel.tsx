import React from 'react';
import { CalendarDays, ClipboardCheck, Plus, Trophy } from 'lucide-react';
import { Button } from '../../../components/ui/UIComponents';
import { Panel } from './Panel';
import type { UpcomingEvent } from './summary';

interface UpcomingPanelProps {
    events: UpcomingEvent[];
    onOpenRegistrations: (eventId: string) => void;
    onOpenTournament: (eventId: string) => void;
    onNewEvent: () => void;
}

const SHOWN = 5;
const ACTION = 'inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl border border-white/10 px-3 text-xs font-semibold text-slate-200 transition-colors hover:border-white/25 hover:text-white focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-500';

const when = (iso: string) => new Date(iso).toLocaleString('pt-PT', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

function signUps({ confirmed, pending, limit }: UpcomingEvent): string {
    const base = limit ? `${confirmed} de ${limit} vagas` : `${confirmed} ${confirmed === 1 ? 'confirmada' : 'confirmadas'}`;
    return pending ? `${base} · ${pending} por confirmar` : base;
}

/** The next events with the two things needed on the day: who is coming and the tournament. */
export const UpcomingPanel: React.FC<UpcomingPanelProps> = ({ events, onOpenRegistrations, onOpenTournament, onNewEvent }) => (
    <Panel icon={<CalendarDays size={18} className="text-brand-400" aria-hidden="true" />} title="Próximos eventos">
        {events.length === 0 ? (
            <div className="flex flex-col items-center gap-4 rounded-xl border border-dashed border-white/10 bg-white/2 p-8 text-center">
                <p className="text-sm text-slate-400">Não há eventos marcados.</p>
                <Button onClick={onNewEvent} className="gap-2"><Plus size={14} aria-hidden="true" /> Criar evento</Button>
            </div>
        ) : (
            <ul className="space-y-3">
                {events.slice(0, SHOWN).map(event => (
                    <li key={event.id} className="rounded-xl border border-white/5 bg-black/20 p-4">
                        <p className="font-medium text-white">
                            {event.title}
                            {event.isDraft && <span className="ml-2 rounded-full bg-amber-400/15 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-300">Rascunho</span>}
                        </p>
                        <p className="mt-1 text-xs text-slate-400">{when(event.date)} · {signUps(event)}</p>
                        <div className="mt-3 flex gap-2">
                            <button type="button" className={ACTION} onClick={() => onOpenRegistrations(event.id)} aria-label={`Inscrições de ${event.title}`}>
                                <ClipboardCheck size={14} aria-hidden="true" /> Inscrições
                            </button>
                            {event.isTournament && (
                                <button type="button" className={ACTION} onClick={() => onOpenTournament(event.id)} aria-label={`Torneio de ${event.title}`}>
                                    <Trophy size={14} aria-hidden="true" /> Torneio
                                </button>
                            )}
                        </div>
                    </li>
                ))}
            </ul>
        )}
    </Panel>
);

import React, { useMemo, useState } from 'react';
import { useQuery } from 'convex/react';
import { CalendarPlus, Loader2, Trophy } from 'lucide-react';
import { Button } from '../../../components/ui/UIComponents';
import { AdminSelect } from '../components/AdminSelect';
import { TournamentStart } from './TournamentStart';
import { TournamentWorkspace } from './TournamentWorkspace';
import { api } from '../../../convex/_generated/api';
import type { Id } from '../../../convex/_generated/dataModel';
import { isEventUpcoming } from '../../../utils/eventTime';
import { formatEventDate } from '../../../utils/share';
import type { Event } from '../../../types';
import type { Notify } from './useRun';

interface TournamentsTabProps {
    events: Event[];
    initialEventId?: string;
    notify: Notify;
    onOpenRegistrations: (eventId: string) => void;
    onNewEvent: () => void;
}

const STATUS_TEXT = { setup: 'A preparar', running: 'A decorrer', finished: 'Terminado' } as const;

/** Next tournament first, then the most recent past ones. */
function sortEvents(events: Event[]): Event[] {
    const upcoming = events.filter(e => isEventUpcoming(e.date)).sort((a, b) => a.date.localeCompare(b.date));
    const past = events.filter(e => !isEventUpcoming(e.date)).sort((a, b) => b.date.localeCompare(a.date));
    return [...upcoming, ...past];
}

/**
 * Runs the tournaments of the association: pick the event, prepare it with
 * the rules of its game, then teams, draw, results and the live table.
 */
export const TournamentsTab: React.FC<TournamentsTabProps> = ({ events, initialEventId, notify, onOpenRegistrations, onNewEvent }) => {
    const summaries = useQuery(api.tournaments.listSummaries);
    const byEvent = useMemo(() => new Map((summaries ?? []).map(s => [s.eventId as string, s])), [summaries]);
    const candidates = useMemo(() => sortEvents(events.filter(e => e.isTournament || byEvent.has(e.id))), [events, byEvent]);
    const [picked, setPicked] = useState<string | undefined>(initialEventId);
    const eventId = picked && candidates.some(e => e.id === picked) ? picked : candidates[0]?.id;
    const event = candidates.find(e => e.id === eventId);
    const data = useQuery(api.tournaments.forEvent, eventId ? { eventId: eventId as Id<'events'> } : 'skip');

    if (summaries === undefined) {
        return <div className="flex justify-center py-20 text-slate-400"><Loader2 className="animate-spin" aria-label="A carregar" /></div>;
    }

    if (!candidates.length || !event) {
        return (
            <div className="rounded-3xl border border-dashed border-white/15 bg-white/[0.02] px-6 py-16 text-center">
                <Trophy size={40} className="mx-auto text-brand-400" />
                <h2 className="mt-4 text-xl font-semibold text-white">Ainda não há torneios</h2>
                <p className="mx-auto mt-2 max-w-md text-sm text-slate-400">
                    Um torneio começa num evento. Crie o evento (data, local, inscrições), marque <b className="text-slate-200">É um torneio</b> e volte aqui para tratar das equipas, do sorteio e dos resultados.
                </p>
                <Button className="mt-6" onClick={onNewEvent}><CalendarPlus size={16} /> Criar o evento do torneio</Button>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            <div className="flex flex-col gap-3 rounded-2xl border border-white/10 bg-white/[0.03] p-4 sm:flex-row sm:items-end">
                <label className="block flex-1">
                    <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-brand-400">Torneio</span>
                    <AdminSelect value={eventId} onChange={e => setPicked(e.target.value)} aria-label="Escolher o torneio">
                        {candidates.map(e => {
                            const s = byEvent.get(e.id);
                            const state = s ? `${STATUS_TEXT[s.status]}${s.total ? ` · ${s.played}/${s.total} jogos` : ''}` : 'Por preparar';
                            return <option key={e.id} value={e.id}>{e.title} — {formatEventDate(e.date)} · {state}</option>;
                        })}
                    </AdminSelect>
                </label>
                <Button variant="outline" onClick={onNewEvent} className="sm:mb-0.5"><CalendarPlus size={16} /> Novo evento</Button>
            </div>

            {data === undefined && <div className="flex justify-center py-16 text-slate-400"><Loader2 className="animate-spin" aria-label="A carregar" /></div>}
            {data === null && <TournamentStart key={event.id} event={event} notify={notify} />}
            {data && (
                <TournamentWorkspace
                    key={data.tournament._id}
                    event={event}
                    tournament={data.tournament}
                    teams={data.teams}
                    matches={data.matches}
                    notify={notify}
                    onOpenRegistrations={() => onOpenRegistrations(event.id)}
                />
            )}
        </div>
    );
};

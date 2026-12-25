import React, { useMemo, useState } from 'react';
import { useQuery } from 'convex/react';
import { CalendarPlus, Edit2, Link2, Trophy, Unlink } from 'lucide-react';
import { Badge, Button } from '../../../components/ui/UIComponents';
import { useData } from '../../../context/DataContext';
import { api } from '../../../convex/_generated/api';
import { isEventUpcoming } from '../../../utils/eventTime';
import { formatEventDate } from '../../../utils/share';
import { normalize } from '../../../utils/text';
import type { Event } from '../../../types';
import { AdminSelect } from '../components/AdminSelect';
import { Field } from '../components/Field';
import { ConfirmAction } from '../tournaments/ConfirmAction';
import { useRun, type Notify } from '../tournaments/useRun';
import type { AdminFormData } from '../types';
import type { AdminClub } from './clubForm';

interface ClubEventsSectionProps {
    club: AdminClub;
    /** Linking an event of the association to a club is the board's call. */
    isBoard: boolean;
    notify: Notify;
    onOpenTournament: (eventId: string) => void;
    onNewEvent: (preset: AdminFormData) => void;
    onEditEvent: (event: Event) => void;
}

const TOURNAMENT_STATUS = { setup: 'A preparar', running: 'A decorrer', finished: 'Terminado' } as const;

/** What is coming first, soonest on top; then the past, latest on top. */
function sortForBoard(events: Event[]): Event[] {
    const ahead = events.filter(e => isEventUpcoming(e.date)).sort((a, b) => a.date.localeCompare(b.date));
    const past = events.filter(e => !isEventUpcoming(e.date)).sort((a, b) => b.date.localeCompare(a.date));
    return [...ahead, ...past];
}

interface EventRowProps {
    event: Event;
    status?: keyof typeof TOURNAMENT_STATUS;
    onOpenTournament: () => void;
    onEdit: () => void;
    onUnlink?: () => void;
}

const EventRow: React.FC<EventRowProps> = ({ event, status, onOpenTournament, onEdit, onUnlink }) => (
    <li className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
        <div className="min-w-0 flex-1">
            <p className="font-medium text-white">{event.title}</p>
            <p className="mt-0.5 text-sm text-slate-400">{formatEventDate(event.date)}{event.location && ` · ${event.location}`}</p>
            <div className="mt-2 flex flex-wrap gap-2 empty:hidden">
                {event.status === 'draft' && <Badge className="border-slate-500/20 bg-slate-500/10 text-slate-300">Rascunho</Badge>}
                {(event.isTournament || status) && <Badge className="border-amber-500/20 bg-amber-500/10 text-amber-300">Torneio · {status ? TOURNAMENT_STATUS[status] : 'Por preparar'}</Badge>}
            </div>
        </div>
        <div className="flex flex-wrap gap-2">
            {(event.isTournament || status) && <Button variant="outline" onClick={onOpenTournament}><Trophy size={16} /> Abrir torneio</Button>}
            <Button variant="ghost" size="icon" onClick={onEdit} aria-label={`Editar ${event.title}`} title="Editar evento"><Edit2 size={16} /></Button>
            {onUnlink && <Button variant="ghost" size="icon" onClick={onUnlink} aria-label={`Tirar ${event.title} do clube`} title="Tirar do clube"><Unlink size={16} /></Button>}
        </div>
    </li>
);

/** The club's events and tournaments, with a way in for each. */
export const ClubEventsSection: React.FC<ClubEventsSectionProps> = ({ club, isBoard, notify, onOpenTournament, onNewEvent, onEditEvent }) => {
    const { adminEvents, categories, updateEvent } = useData();
    const summaries = useQuery(api.tournaments.listSummaries);
    const { busy, run } = useRun(notify);
    const [toLink, setToLink] = useState('');
    const [unlinking, setUnlinking] = useState<Event | null>(null);

    const statusOf = useMemo(() => new Map((summaries ?? []).map(s => [s.eventId as string, s.status])), [summaries]);
    const mine = useMemo(() => sortForBoard(adminEvents.filter(e => e.clubId === club._id)), [adminEvents, club._id]);
    const free = useMemo(() => (isBoard ? sortForBoard(adminEvents.filter(e => !e.clubId)) : []), [adminEvents, isBoard]);

    const setClub = (event: Event, clubId: string | null, done: string) => run(async () => {
        const result = await updateEvent(event.id, { clubId });
        if (result.success === false) throw new Error(result.error);
    }, done);
    const link = async () => {
        const event = free.find(e => e.id === toLink);
        if (event && (await setClub(event, club._id, `"${event.title}" passou para o clube.`)).ok) setToLink('');
    };
    const unlink = async (event: Event) => {
        if ((await setClub(event, null, `"${event.title}" deixou de ser do clube.`)).ok) setUnlinking(null);
    };
    const preset = { clubId: club._id, location: club.venue ?? '' };
    // The form opens on the first category, which is rarely the one of a match; a theatre club keeps it
    const sports = categories.find(c => normalize(c.name).startsWith('despor'));
    const sporting = sports ? { categoryId: sports.id } : {};
    const playsTournaments = mine.some(e => e.isTournament);

    return (
        <div className="space-y-6">
            <div className="flex flex-col gap-3 sm:flex-row">
                <Button onClick={() => onNewEvent({ ...preset, ...sporting, isTournament: true, tournamentType: club.modality, registrationOpen: true })}><Trophy size={16} /> Novo torneio</Button>
                <Button variant="outline" onClick={() => onNewEvent(playsTournaments ? { ...preset, ...sporting } : preset)}><CalendarPlus size={16} /> Novo evento</Button>
            </div>
            {mine.length ? (
                <ul className="divide-y divide-white/10 rounded-2xl border border-white/10 bg-dark-surface">
                    {mine.map(e => (
                        <EventRow key={e.id} event={e} status={statusOf.get(e.id)} onOpenTournament={() => onOpenTournament(e.id)} onEdit={() => onEditEvent(e)} onUnlink={isBoard ? () => setUnlinking(e) : undefined} />
                    ))}
                </ul>
            ) : (
                <p className="rounded-2xl border border-dashed border-white/15 p-8 text-center text-sm leading-relaxed text-slate-400">Este clube ainda não tem eventos. Crie o primeiro: aparece aqui, na agenda e na página do clube.</p>
            )}
            {free.length > 0 && (
                <div className="flex flex-col gap-3 rounded-2xl border border-white/10 bg-white/[0.03] p-5 sm:flex-row sm:items-end">
                    <Field label="Juntar um evento que já existe" className="min-w-0 flex-1">
                        <AdminSelect value={toLink} onChange={e => setToLink(e.target.value)}>
                            <option value="">Escolha o evento</option>
                            {free.map(e => <option key={e.id} value={e.id}>{e.title} ({new Date(e.date).toLocaleDateString('pt-PT')})</option>)}
                        </AdminSelect>
                    </Field>
                    <Button variant="outline" className="h-12" disabled={!toLink || busy} onClick={() => void link()}><Link2 size={16} /> Juntar</Button>
                </div>
            )}
            {unlinking && (
                <ConfirmAction
                    icon={<Unlink size={20} />}
                    eyebrow="Eventos do clube"
                    title="Tirar do clube?"
                    description={`"${unlinking.title}" sai da página do clube e deixa de contar para o ranking. Continua na agenda da associação.`}
                    confirmLabel="Tirar do clube"
                    tone="warning"
                    busy={busy}
                    onCancel={() => setUnlinking(null)}
                    onConfirm={() => void unlink(unlinking)}
                />
            )}
        </div>
    );
};

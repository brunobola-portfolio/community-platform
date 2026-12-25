import React, { useMemo, useState } from 'react';
import { useMutation } from 'convex/react';
import { CalendarDays, Clock, FileText, ListOrdered, ScrollText, Trash2, TriangleAlert } from 'lucide-react';
import { Button } from '../../../components/ui/UIComponents';
import { useData } from '../../../context/DataContext';
import { api } from '../../../convex/_generated/api';
import { cn } from '../../../utils/cn';
import type { Event } from '../../../types';
import { DeleteConfirmDialog } from '../components/DeleteConfirmDialog';
import { SaveBar } from '../components/SaveBar';
import { ConfirmAction } from '../tournaments/ConfirmAction';
import { useRun, type Notify } from '../tournaments/useRun';
import type { AdminFormData } from '../types';
import { changedFields, draftFrom, toClubUpdate, type AdminClub, type ClubDraft, type SetClubField } from './clubForm';
import { ClubEditorHeader } from './ClubEditorHeader';
import { ClubEventsSection } from './ClubEventsSection';
import { ClubRankingSection } from './ClubRankingSection';
import { ClubInfoSection, ClubPageSection, ClubRulesSection } from './ClubSections';

interface ClubEditorProps {
    club: AdminClub;
    /** False for someone limited to some clubs, who edits but never deletes. */
    isBoard: boolean;
    notify: Notify;
    onBack: () => void;
    onOpenTournament: (eventId: string) => void;
    onNewEvent: (preset: AdminFormData) => void;
    onEditEvent: (event: Event) => void;
}

const SECTIONS = [
    { id: 'events', label: 'Eventos', icon: CalendarDays },
    { id: 'page', label: 'Página', icon: FileText },
    { id: 'info', label: 'Horário e contactos', icon: Clock },
    { id: 'rules', label: 'Regulamento', icon: ScrollText },
    { id: 'ranking', label: 'Ranking', icon: ListOrdered },
] as const;
type Section = (typeof SECTIONS)[number]['id'];

/** The unsaved edits on top of the saved club, so what others save meanwhile still arrives. */
function useClubDraft(club: AdminClub) {
    const [edits, setEdits] = useState<Partial<ClubDraft>>({});
    const saved = useMemo(() => draftFrom(club), [club]);
    const draft: ClubDraft = { ...saved, ...edits };
    const changes = changedFields(saved, edits);
    const set: SetClubField = (key, value) => setEdits(e => ({ ...e, [key]: value }));
    return { draft, changes, set, dirty: Object.keys(changes).length > 0, reset: () => setEdits({}) };
}

/** One club: its events, then what its page says, section by section with a single save. */
export const ClubEditor: React.FC<ClubEditorProps> = ({ club, isBoard, notify, onBack, onOpenTournament, onNewEvent, onEditEvent }) => {
    const update = useMutation(api.clubs.update);
    const remove = useMutation(api.clubs.remove);
    const { logActivity } = useData();
    const { busy, run } = useRun(notify);
    const { draft, changes, set, dirty, reset } = useClubDraft(club);
    const [section, setSection] = useState<Section>(club.published ? 'events' : 'page');
    const [askLeave, setAskLeave] = useState(false);
    const [askDelete, setAskDelete] = useState(false);

    const save = async () => {
        const result = await run(() => update(toClubUpdate(club, draft, changes)), 'Clube guardado.');
        if (!result.ok) return;
        reset();
        logActivity('update', 'Clube', `Clube atualizado: ${draft.name}`);
    };
    const confirmDelete = async () => {
        const result = await run(() => remove({ id: club._id }), `"${club.name}" foi apagado. Os eventos continuam na agenda.`);
        if (!result.ok) return;
        logActivity('delete', 'Clube', `Clube apagado: ${club.name}`);
        onBack();
    };

    return (
        <div className="space-y-6">
            <ClubEditorHeader club={club} dirty={dirty} notify={notify} onBack={() => (dirty ? setAskLeave(true) : onBack())} />

            <div role="tablist" aria-label="Secções do clube" className="no-scrollbar flex gap-1 overflow-x-auto rounded-2xl border border-white/10 bg-black/20 p-1">
                {SECTIONS.map(s => (
                    <button
                        key={s.id}
                        type="button"
                        role="tab"
                        aria-selected={section === s.id}
                        onClick={() => setSection(s.id)}
                        className={cn(
                            'flex min-h-11 shrink-0 items-center gap-2 rounded-xl px-4 text-sm font-medium transition focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand-500',
                            section === s.id ? 'bg-brand-600 text-white shadow' : 'text-slate-400 hover:bg-white/5 hover:text-white',
                        )}
                    >
                        <s.icon size={16} aria-hidden="true" /> {s.label}
                    </button>
                ))}
            </div>

            <div role="tabpanel">
                {section === 'events' && <ClubEventsSection club={club} isBoard={isBoard} notify={notify} onOpenTournament={onOpenTournament} onNewEvent={onNewEvent} onEditEvent={onEditEvent} />}
                {section === 'page' && <ClubPageSection draft={draft} set={set} />}
                {section === 'info' && <ClubInfoSection draft={draft} set={set} />}
                {section === 'rules' && <ClubRulesSection draft={draft} set={set} />}
                {section === 'ranking' && <ClubRankingSection club={club} draft={draft} set={set} pointsChanged={'rankingPoints' in changes || 'rankingParticipation' in changes} />}
            </div>

            {section === 'page' && isBoard && (
                <Button variant="ghost" className="text-red-300 hover:text-red-200 dark:text-red-300 dark:hover:text-red-200" onClick={() => setAskDelete(true)}><Trash2 size={16} /> Apagar clube</Button>
            )}
            {(section !== 'events' || dirty) && <SaveBar onSave={() => void save()} isSaving={busy} dirty={dirty} onDiscard={reset} />}

            {askLeave && (
                <ConfirmAction
                    icon={<TriangleAlert size={20} />}
                    eyebrow="Alterações por guardar"
                    title="Descartar alterações?"
                    description="Vai sair deste clube com alterações que ainda não guardou. Se descartar, perdem-se."
                    confirmLabel="Descartar"
                    tone="danger"
                    busy={busy}
                    onCancel={() => setAskLeave(false)}
                    onConfirm={onBack}
                />
            )}
            {askDelete && <DeleteConfirmDialog deleteConfirm={{ type: 'club', id: club._id, title: club.name }} isDeleting={busy} onCancel={() => setAskDelete(false)} onConfirm={() => void confirmDelete()} />}
        </div>
    );
};

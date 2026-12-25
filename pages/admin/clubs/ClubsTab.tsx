import React, { useState } from 'react';
import { useMutation, useQuery } from 'convex/react';
import { Loader2, Plus, Shield } from 'lucide-react';
import { Button } from '../../../components/ui/UIComponents';
import { useData } from '../../../context/DataContext';
import { api } from '../../../convex/_generated/api';
import type { Event } from '../../../types';
import type { AdminFormData } from '../types';
import { useRun, type Notify } from '../tournaments/useRun';
import { ClubEditor } from './ClubEditor';
import { ClubRow } from './ClubRow';
import { NewClubModal } from './NewClubModal';

interface ClubsTabProps {
    notify: Notify;
    /** Opens the tournament workspace of one event. */
    onOpenTournament: (eventId: string) => void;
    /** Opens the event form with these fields already filled in. */
    onNewEvent: (preset: AdminFormData) => void;
    onEditEvent: (event: Event) => void;
}

/**
 * The association's clubs: a short list, then one club at a time. Whoever is
 * limited to some clubs sees and edits only theirs; creating, ordering and
 * deleting stay with the board, as the server enforces.
 */
export const ClubsTab: React.FC<ClubsTabProps> = ({ notify, onOpenTournament, onNewEvent, onEditEvent }) => {
    const clubs = useQuery(api.clubs.listAll);
    const me = useQuery(api.users.me);
    const reorder = useMutation(api.clubs.reorder);
    const { logActivity } = useData();
    const { busy, run } = useRun(notify);
    const [selectedId, setSelectedId] = useState<string>();
    const [creating, setCreating] = useState(false);

    if (clubs === undefined || !me) {
        return <div className="flex justify-center py-20 text-slate-400"><Loader2 className="animate-spin" aria-label="A carregar" /></div>;
    }

    const isBoard = me.clubIds === null;
    const selected = clubs.find(c => c._id === selectedId);
    if (selected) {
        return <ClubEditor key={selected._id} club={selected} isBoard={isBoard} notify={notify} onBack={() => setSelectedId(undefined)} onOpenTournament={onOpenTournament} onNewEvent={onNewEvent} onEditEvent={onEditEvent} />;
    }

    const move = (index: number, step: -1 | 1) => {
        const ids = clubs.map(c => c._id);
        [ids[index], ids[index + step]] = [ids[index + step], ids[index]];
        void run(() => reorder({ ids }));
    };
    const modal = creating && (
        <NewClubModal
            notify={notify}
            onClose={() => setCreating(false)}
            onCreated={(id, name) => {
                setCreating(false);
                setSelectedId(id);
                logActivity('create', 'Clube', `Clube criado: ${name}`);
                notify('Clube criado. Complete a página e publique-a quando estiver pronta.');
            }}
        />
    );

    if (!clubs.length) {
        return (
            <div className="rounded-3xl border border-dashed border-white/15 bg-white/[0.02] px-6 py-16 text-center">
                <Shield size={40} className="mx-auto text-brand-400" aria-hidden="true" />
                <h2 className="mt-4 text-xl font-semibold text-white">{isBoard ? 'Dê uma casa a cada secção' : 'Ainda não tem nenhum clube atribuído'}</h2>
                <p className="mx-auto mt-2 max-w-md text-slate-400">
                    {isBoard
                        ? 'Petanca, sueca, futsal, teatro: cada clube fica com a sua página, os seus eventos e torneios, o regulamento e o ranking da época.'
                        : 'O seu acesso está limitado a clubes, mas nenhum lhe foi atribuído. Peça à Direção para o fazer em Acessos.'}
                </p>
                {isBoard && <Button className="mt-6" onClick={() => setCreating(true)}><Plus size={16} /> Criar o primeiro clube</Button>}
                {modal}
            </div>
        );
    }

    return (
        <div className="space-y-4">
            {isBoard && (
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <p className="text-sm text-slate-400">A ordem é a mesma da página pública dos clubes.</p>
                    <Button className="shrink-0 whitespace-nowrap" onClick={() => setCreating(true)}><Plus size={16} /> Novo clube</Button>
                </div>
            )}
            <ul className="space-y-3">
                {clubs.map((club, i) => (
                    <ClubRow
                        key={club._id}
                        club={club}
                        onOpen={() => setSelectedId(club._id)}
                        onMoveUp={isBoard && clubs.length > 1 ? () => move(i, -1) : undefined}
                        onMoveDown={isBoard && clubs.length > 1 ? () => move(i, 1) : undefined}
                        isFirst={i === 0}
                        isLast={i === clubs.length - 1}
                        busy={busy}
                    />
                ))}
            </ul>
            {modal}
        </div>
    );
};

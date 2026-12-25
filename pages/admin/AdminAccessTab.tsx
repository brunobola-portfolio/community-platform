/**
 * Acessos admin tab: who can sign in to the portal and what each person runs.
 *
 * Self-contained like the quotas tab: the users list is admin-only and has
 * nothing to do with the public data DataContext serves.
 */
import React, { useState } from 'react';
import { useMutation, useQuery } from 'convex/react';
import { ConvexError } from 'convex/values';
import { Clock, KeyRound, ShieldCheck, UserPlus } from 'lucide-react';
import { Button, cn } from '../../components/ui/UIComponents';
import { EntityList } from './components/EntityList';
import { DeleteConfirmDialog } from './components/DeleteConfirmDialog';
import { GrantAccessModal } from './access/GrantAccessModal';
import { ManageAccessModal } from './access/ManageAccessModal';
import { ACCESS_OPTIONS, kindOf, optionFor, type AccessKind, type AccessRow, type ClubOption } from './access/accessKinds';
import { entryState } from '../../utils/accessView';
import type { ListFilter, ListSort } from '../../hooks/useAdminList';
import type { ToastState } from './types';
import { api } from '../../convex/_generated/api';

interface AdminAccessTabProps {
    siteName: string;
    notify: (message: string, type?: ToastState['type']) => void;
}

const PLURAL: Partial<Record<AccessKind, string>> = { admin: 'Administradores', user: 'Sócios' };
const FILTERS: ListFilter<AccessRow>[] = [
    { key: 'all', label: 'Todos', predicate: () => true },
    ...ACCESS_OPTIONS.map(o => ({ key: o.kind, label: PLURAL[o.kind] ?? o.title, predicate: (r: AccessRow) => kindOf(r) === o.kind })),
    { key: 'pending', label: 'Por entrar', predicate: r => entryState(r).pending },
];
const SORTS: ListSort<AccessRow>[] = [
    // The server already sends administrators first, then the board, then members
    { key: 'role', label: 'Por tipo de acesso', compare: () => 0 },
    { key: 'seen', label: 'Último acesso', compare: (a, b) => (b.lastSeenAt ?? 0) - (a.lastSeenAt ?? 0) },
    { key: 'recent', label: 'Mais recentes', compare: (a, b) => b.createdAt - a.createdAt },
    { key: 'name', label: 'Nome A–Z', compare: (a, b) => (a.name || a.email).localeCompare(b.name || b.email, 'pt') },
];

const TONES: Partial<Record<AccessKind, string>> = {
    admin: 'border-amber-400/30 bg-amber-400/10 text-amber-200',
    user: 'border-white/10 bg-white/5 text-slate-300',
};

const AccessPill: React.FC<{ row: AccessRow; clubs: ClubOption[] | undefined }> = ({ row, clubs }) => {
    const kind = kindOf(row);
    const names = row.clubIds && clubs ? clubs.filter(c => row.clubIds?.includes(c.id)).map(c => c.name) : [];
    return (
        <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className={cn('inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold', TONES[kind] ?? 'border-brand-500/40 bg-brand-500/15 text-white')}>
                {kind === 'admin' && <ShieldCheck size={12} aria-hidden="true" />}{optionFor(kind).title}
            </span>
            {row.clubIds && clubs && <span className="text-[11px] text-slate-400">{names.length ? `só ${names.join(', ')}` : 'sem clubes'}</span>}
            {row.isSelf && <span className="text-[11px] text-slate-400">(a sua conta)</span>}
        </span>
    );
};

const LastSeen: React.FC<{ row: AccessRow }> = ({ row }) => {
    const { text, pending } = entryState(row);
    return (
        <span className={cn('inline-flex items-center gap-1.5 text-xs', pending ? 'font-semibold text-amber-300' : 'text-slate-400')}>
            {pending && <Clock size={12} aria-hidden="true" />}{text}
        </span>
    );
};

const Intro: React.FC<{ onGrant: () => void }> = ({ onGrant }) => (
    <div className="flex flex-col gap-3 rounded-2xl border border-white/10 bg-dark-surface p-5 md:flex-row md:items-center md:justify-between">
        <p className="flex items-start gap-3 text-sm text-slate-300">
            <KeyRound size={18} className="mt-0.5 shrink-0 text-brand-400" aria-hidden="true" />
            Escolha o que cada pessoa faz e ela só vê isso. Recebe uma palavra-passe temporária e, ao entrar, escolhe a sua.
        </p>
        <Button onClick={onGrant} className="w-full shrink-0 shadow-lg md:w-auto">
            <UserPlus size={18} /> Dar acesso
        </Button>
    </div>
);

export const AdminAccessTab: React.FC<AdminAccessTabProps> = ({ siteName, notify }) => {
    const rows = useQuery(api.access.list);
    const clubs = useQuery(api.access.clubOptions);
    const removeUser = useMutation(api.access.remove);
    const [granting, setGranting] = useState(false);
    const [managing, setManaging] = useState<AccessRow | null>(null);
    const [pendingRemove, setPendingRemove] = useState<AccessRow | null>(null);
    const [removing, setRemoving] = useState(false);

    const confirmRemove = async () => {
        if (!pendingRemove) return;
        setRemoving(true);
        try {
            await removeUser({ userId: pendingRemove.id });
            notify(`A conta ${pendingRemove.email} foi removida.`);
        } catch (err) {
            notify(err instanceof ConvexError ? String(err.data) : 'Não foi possível remover a conta.', 'error');
        } finally {
            setRemoving(false);
            setPendingRemove(null);
        }
    };

    return (
        <div className="space-y-6 animate-fade-in-up">
            <Intro onGrant={() => setGranting(true)} />

            <EntityList<AccessRow>
                items={rows ?? []}
                isLoading={rows === undefined}
                getKey={row => row.id}
                getTitle={row => row.name || row.email}
                getSubtitle={row => (row.name ? row.email : undefined)}
                getStatus={row => <span className="flex flex-wrap items-center gap-x-3 gap-y-1"><AccessPill row={row} clubs={clubs} /><LastSeen row={row} /></span>}
                search={row => `${row.name} ${row.email} ${optionFor(kindOf(row)).title}`}
                filters={FILTERS}
                sorts={SORTS}
                searchPlaceholder="Pesquisar por nome ou email"
                noun={['conta', 'contas']}
                columns={[
                    { header: 'Pessoa', cell: row => (
                        <span className="block">
                            <span className="block font-medium text-white">{row.name || row.email}</span>
                            {row.name && <span className="block text-xs text-slate-400">{row.email}</span>}
                        </span>
                    ) },
                    { header: 'Acesso', cell: row => <AccessPill row={row} clubs={clubs} /> },
                    { header: 'Último acesso', cell: row => <LastSeen row={row} /> },
                ]}
                onEdit={setManaging}
                onDelete={row => {
                    if (row.isSelf) { notify('Não pode remover a sua própria conta.', 'info'); return; }
                    setPendingRemove(row);
                }}
                emptyIcon={UserPlus}
                emptyTitle="Ainda não há contas"
                emptyDescription="Dê acesso à direção ou aos sócios: cada pessoa recebe uma palavra-passe temporária."
                onCreate={() => setGranting(true)}
                createLabel="Dar acesso"
            />

            <GrantAccessModal isOpen={granting} onClose={() => setGranting(false)} siteName={siteName} notify={notify} />
            {managing && <ManageAccessModal key={managing.id} row={managing} onClose={() => setManaging(null)} siteName={siteName} notify={notify} />}
            {pendingRemove && (
                <DeleteConfirmDialog
                    deleteConfirm={{ type: 'account', id: pendingRemove.id, title: pendingRemove.email }}
                    isDeleting={removing}
                    onCancel={() => setPendingRemove(null)}
                    onConfirm={confirmRemove}
                />
            )}
        </div>
    );
};

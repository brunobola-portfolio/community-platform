import React from 'react';
import { ArrowDown, ArrowUp, ChevronRight, Shield } from 'lucide-react';
import { Badge } from '../../../components/ui/UIComponents';
import type { AdminClub } from './clubForm';

interface ClubRowProps {
    club: AdminClub;
    onOpen: () => void;
    /** Absent when the person cannot order the clubs. */
    onMoveUp?: () => void;
    onMoveDown?: () => void;
    isFirst: boolean;
    isLast: boolean;
    busy: boolean;
}

const MOVE = 'flex h-11 w-11 items-center justify-center rounded-lg text-slate-400 hover:bg-white/5 hover:text-white disabled:pointer-events-none disabled:opacity-30 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand-500';

export const ClubStatusBadge: React.FC<{ published: boolean }> = ({ published }) => (
    published
        ? <Badge className="border-emerald-500/20 bg-emerald-500/10 text-emerald-400">Publicado</Badge>
        : <Badge className="border-slate-500/20 bg-slate-500/10 text-slate-300">Rascunho</Badge>
);

export const ClubRow: React.FC<ClubRowProps> = ({ club, onOpen, onMoveUp, onMoveDown, isFirst, isLast, busy }) => (
    <li className="flex items-stretch overflow-hidden rounded-2xl border border-white/10 bg-dark-surface transition hover:border-white/20">
        <button type="button" onClick={onOpen} className="flex min-w-0 flex-1 items-center gap-4 p-4 text-left hover:bg-white/[0.03] focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-500">
            {club.imageUrl
                ? <img src={club.imageUrl} alt="" className="h-16 w-16 shrink-0 rounded-xl object-cover" />
                : <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl bg-brand-500/15 text-brand-300"><Shield size={24} aria-hidden="true" /></span>}
            <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <span className="text-lg font-semibold text-white">{club.name}</span>
                    <ClubStatusBadge published={club.published} />
                </span>
                <span className="mt-1 block text-sm text-slate-400">{club.modality} · {club.eventCount === 1 ? '1 evento' : `${club.eventCount} eventos`}</span>
            </span>
            <ChevronRight size={18} className="shrink-0 text-slate-500" aria-hidden="true" />
        </button>
        {onMoveUp && onMoveDown && (
            <div className="flex shrink-0 flex-col justify-center border-l border-white/10 px-1">
                <button type="button" className={MOVE} onClick={onMoveUp} disabled={isFirst || busy} aria-label={`Subir ${club.name}`} title="Subir"><ArrowUp size={16} /></button>
                <button type="button" className={MOVE} onClick={onMoveDown} disabled={isLast || busy} aria-label={`Descer ${club.name}`} title="Descer"><ArrowDown size={16} /></button>
            </div>
        )}
    </li>
);

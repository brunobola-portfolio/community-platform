import React from 'react';
import { useQuery } from 'convex/react';
import { History } from 'lucide-react';
import { Button } from '../../../components/ui/UIComponents';
import { api } from '../../../convex/_generated/api';
import type { Id } from '../../../convex/_generated/dataModel';
import { findPreset } from '../../../convex/lib/tournament/rules';
import { formatEventDate } from '../../../utils/share';
import { formatName } from '../../../utils/tournamentText';

interface LastRulesProps {
    eventId: string;
    disabled: boolean;
    onUse: (tournamentId: Id<'tournaments'>, title: string) => void;
}

/** A club plays most of its tournaments the same way: one press repeats the rules of the last one. */
export const LastRules: React.FC<LastRulesProps> = ({ eventId, disabled, onUse }) => {
    const last = useQuery(api.tournaments.lastOfClub, { eventId: eventId as Id<'events'> });
    if (!last) return null;
    const preset = findPreset(last.preset);
    const size = preset.teamSizes?.find(s => s.size === last.teamSize)?.label ?? (last.teamSize === 1 ? 'Individual' : `Equipas de ${last.teamSize}`);
    return (
        <div className="mt-6 flex flex-col gap-3 rounded-2xl border border-brand-500/40 bg-brand-500/10 p-4 sm:flex-row sm:items-center">
            <History size={20} aria-hidden="true" className="hidden shrink-0 text-brand-300 sm:block" />
            <div className="flex-1">
                <h3 className="font-semibold text-white">Jogar como da última vez?</h3>
                <p className="mt-1 text-sm text-slate-200">{last.title}, {formatEventDate(last.date)}: {[preset.label, formatName(last), size].join(' · ')}.</p>
                <p className="mt-0.5 text-xs text-slate-400">Copia só as regras. O preço vem do evento, e as equipas começam do zero.</p>
            </div>
            <Button variant="outline" disabled={disabled} onClick={() => onUse(last._id, last.title)}>Usar as mesmas regras</Button>
        </div>
    );
};

import React from 'react';
import { useQuery } from 'convex/react';
import { AlertTriangle } from 'lucide-react';
import { api } from '../../../convex/_generated/api';
import { AdminSelect } from '../components/AdminSelect';
import { Field } from '../components/Field';

interface ClubFieldProps {
    value: string;
    onChange: (clubId: string) => void;
}

/**
 * Which club an event belongs to. Hidden while the association has no clubs;
 * whoever is limited to some clubs has to pick one of theirs, because the
 * server refuses their events without it.
 */
export const ClubField: React.FC<ClubFieldProps> = ({ value, onChange }) => {
    const clubs = useQuery(api.clubs.listAll);
    const me = useQuery(api.users.me);
    if (!clubs || !me) return null;
    const limited = me.clubIds !== null;

    if (limited && clubs.length === 0) {
        return (
            <p className="flex gap-2 rounded-xl border border-amber-500/20 bg-amber-500/10 p-3 text-xs leading-relaxed text-amber-200">
                <AlertTriangle size={14} className="mt-0.5 shrink-0" />
                O seu acesso ainda não tem nenhum clube, por isso não pode guardar eventos. Peça à Direção para lhe atribuir um em Acessos.
            </p>
        );
    }
    if (clubs.length === 0) return null;

    return (
        <Field label={limited ? 'Clube' : 'Clube (opcional)'} hint="O evento aparece também na página do clube.">
            <AdminSelect value={value} onChange={e => onChange(e.target.value)} required={limited}>
                <option value="" disabled={limited}>{limited ? 'Escolha o clube' : 'Nenhum: é da associação'}</option>
                {value && !clubs.some(c => c._id === value) && <option value={value}>Clube atual (já não existe)</option>}
                {clubs.map(c => <option key={c._id} value={c._id}>{c.name}</option>)}
            </AdminSelect>
        </Field>
    );
};

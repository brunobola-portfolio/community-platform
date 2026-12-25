import React from 'react';
import { AlertTriangle } from 'lucide-react';
import { teamWarnings, type ViewTeam } from '../../../utils/tournamentView';

interface TeamWarningsProps {
    teams: ViewTeam[];
    setup: boolean;
}

/**
 * Two mistakes that only show on the day: a team whose registration was
 * cancelled after the import, and the same person written down in two teams
 * (a phone call and a form, or a partner who also signed up alone).
 */
export const TeamWarnings: React.FC<TeamWarningsProps> = ({ teams, setup }) => {
    const { gone, shared } = teamWarnings(teams);
    if (!gone.length && !shared.length) return null;
    return (
        <div role="status" className="flex gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-100">
            <AlertTriangle size={18} aria-hidden="true" className="mt-0.5 shrink-0 text-amber-300" />
            <ul className="space-y-1.5">
                {gone.map(t => (
                    <li key={t._id}>
                        <b>{t.code} · {t.name}</b>: {t.melee ? 'a inscrição de um dos jogadores' : 'a inscrição'} foi {t.registrationGone === 'cancelled' ? 'cancelada' : 'apagada'} depois de importada.{' '}
                        {t.melee ? 'Se já não joga, edite a equipa e tire esse nome.' : setup ? 'Se já não joga, apague a equipa antes do sorteio.' : 'Se já não joga, use «Desistiu».'}
                    </li>
                ))}
                {shared.map(s => (
                    <li key={s.name}><b>{s.name}</b> aparece em mais do que uma equipa ({s.codes.join(', ')}). Confirme com quem joga e corrija a equipa errada.</li>
                ))}
            </ul>
        </div>
    );
};

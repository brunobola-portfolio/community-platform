import React, { useState } from 'react';
import { useMutation } from 'convex/react';
import { Shuffle, Undo2 } from 'lucide-react';
import { Button } from '../../../components/ui/UIComponents';
import { api } from '../../../convex/_generated/api';
import type { Doc } from '../../../convex/_generated/dataModel';
import { isAlone } from '../../../convex/lib/tournament/melee';
import type { ViewTeam } from '../../../utils/tournamentView';
import { ConfirmAction } from './ConfirmAction';
import { useRun, type Notify } from './useRun';

interface MeleeCardProps {
    tournament: Doc<'tournaments'>;
    teams: ViewTeam[];
    notify: Notify;
}

/** What drawing these people gives: "4 equipas de 2 e 1 pessoa sem parceiro". */
function outcome(people: number, size: number): string {
    const full = Math.floor(people / size);
    const left = people % size;
    const teams = full ? `${full} ${full === 1 ? 'equipa' : 'equipas'} de ${size}` : '';
    const rest = left === 0 ? '' : left === 1 ? '1 pessoa fica sem parceiro' : `1 equipa fica só com ${left}`;
    return [teams, rest].filter(Boolean).join('; ');
}

/**
 * "À mêlée": people who signed up alone get their partners by lot. Shown only
 * when there is somebody to pair, or a draw of partners to take back.
 */
export const MeleeCard: React.FC<MeleeCardProps> = ({ tournament, teams, notify }) => {
    const formTeams = useMutation(api.tournamentMelee.formTeams);
    const undoTeams = useMutation(api.tournamentMelee.undoTeams);
    const { busy, run } = useRun(notify);
    const [asking, setAsking] = useState<'form' | 'undo' | null>(null);
    const alone = teams.filter(t => isAlone(t, tournament.teamSize)).length;
    const drawn = teams.filter(t => t.melee).length;
    if (tournament.status !== 'setup' || (alone < 2 && !drawn)) return null;

    const args = { tournamentId: tournament._id };
    const close = (r: { ok: boolean }) => { if (r.ok) setAsking(null); };
    const form = () => void run(() => formTeams(args), r => `${r.teams} ${r.teams === 1 ? 'equipa formada' : 'equipas formadas'} à sorte.${r.short ? ' Falta um jogador numa delas: acrescente-o ou deixe jogar assim.' : ''}`).then(close);
    const undo = () => void run(() => undoTeams(args), n => `Equipas desfeitas: ${n} pessoas de novo sozinhas.`).then(close);

    return (
        <section className="flex flex-col gap-3 rounded-2xl border border-brand-500/40 bg-brand-500/10 p-4 md:flex-row md:items-center">
            <div className="flex-1">
                <h3 className="font-semibold text-white">Parceiros à sorte (à mêlée)</h3>
                <p className="mt-1 text-sm text-slate-200">
                    {alone >= 2 ? <><b>{alone} pessoas</b> estão sozinhas. O sorteio dá: {outcome(alone, tournament.teamSize)}.</> : <>{drawn === 1 ? 'Uma equipa foi formada' : `${drawn} equipas foram formadas`} à sorte. Pode desfazer até ao sorteio dos jogos.</>}
                </p>
            </div>
            <div className="flex flex-wrap gap-2">
                {drawn > 0 && <Button size="sm" variant="ghost" disabled={busy} onClick={() => setAsking('undo')}><Undo2 size={14} /> Desfazer equipas</Button>}
                {alone >= 2 && <Button size="sm" disabled={busy} onClick={() => setAsking('form')}><Shuffle size={14} /> Formar equipas à sorte</Button>}
            </div>
            {asking && (
                <ConfirmAction
                    icon={asking === 'form' ? <Shuffle size={20} /> : <Undo2 size={20} />}
                    eyebrow="Parceiros à sorte"
                    title={asking === 'form' ? `Juntar ${alone} pessoas à sorte?` : 'Desfazer as equipas à sorte?'}
                    description={asking === 'form' ? `${outcome(alone, tournament.teamSize)}. As equipas que já estão completas não mudam.` : 'Cada pessoa volta a ficar sozinha, com o seu telemóvel e o seu pagamento.'}
                    confirmLabel={asking === 'form' ? 'Formar equipas' : 'Desfazer equipas'}
                    tone={asking === 'form' ? 'brand' : 'warning'}
                    busy={busy}
                    onCancel={() => setAsking(null)}
                    onConfirm={asking === 'form' ? form : undo}
                >
                    <p className="text-sm text-slate-400">{asking === 'form' ? <>Confirme primeiro que já estão todos na lista. Uma equipa só fica <b className="text-slate-200">Paga</b> quando todos os seus jogadores pagaram.</> : 'As letras das equipas voltam a ser dadas por ordem de chegada.'}</p>
                </ConfirmAction>
            )}
        </section>
    );
};

import React from 'react';
import { Ban, Undo2 } from 'lucide-react';
import { ConfirmAction } from '../ConfirmAction';
import { formatScore, type ViewMatch, type ViewTeam } from '../../../../utils/tournamentView';

interface MatchDialogProps {
    match: ViewMatch;
    /** "Mesa 3", "Pista 3", or nothing while the match has no place. */
    place?: string;
    teamA?: ViewTeam;
    teamB?: ViewTeam;
    busy: boolean;
    onCancel: () => void;
    onConfirm: () => void;
}

export const VoidDialog: React.FC<MatchDialogProps> = ({ place, teamA, teamB, busy, onCancel, onConfirm }) => (
    <ConfirmAction
        icon={<Ban size={20} />}
        eyebrow={place ?? 'Jogo'}
        title="Este jogo não se vai jogar?"
        description={`${teamA?.name} contra ${teamB?.name} fica como «Não se joga»: não conta pontos para ninguém e deixa de impedir o fim do torneio.`}
        confirmLabel="Não se joga"
        tone="warning"
        busy={busy}
        onCancel={onCancel}
        onConfirm={onConfirm}
    >
        <p className="text-sm text-slate-400">Se uma equipa saiu do torneio, use antes <b className="text-slate-200">Desistiu</b> em Equipas: trata de todos os jogos dela de uma vez.</p>
    </ConfirmAction>
);

export const ClearDialog: React.FC<MatchDialogProps> = ({ match, place, teamA, teamB, busy, onCancel, onConfirm }) => (
    <ConfirmAction
        icon={<Undo2 size={20} />}
        eyebrow={place ?? 'Resultado'}
        title="Anular este resultado?"
        description={`${teamA?.name} ${formatScore(match.scoreA)} – ${formatScore(match.scoreB)} ${teamB?.name}. O jogo volta a «Por jogar» e sai da classificação, no site e no televisor.`}
        confirmLabel="Anular resultado"
        tone="warning"
        busy={busy}
        onCancel={onCancel}
        onConfirm={onConfirm}
    >
        <p className="text-sm text-slate-400">Para trocar só os números, feche e use <b className="text-slate-200">Corrigir</b>.</p>
    </ConfirmAction>
);

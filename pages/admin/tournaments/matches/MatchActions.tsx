import React, { useState } from 'react';
import { useMutation } from 'convex/react';
import { Ban, Megaphone, Pause, Pencil, Play, RotateCcw, Undo2 } from 'lucide-react';
import { Button } from '../../../../components/ui/UIComponents';
import { api } from '../../../../convex/_generated/api';
import type { Doc, Id } from '../../../../convex/_generated/dataModel';
import { isInPlay } from '../../../../convex/lib/tournament/courts';
import { needsWinner } from '../../../../convex/lib/tournament/rules';
import type { ViewMatch, ViewTeam } from '../../../../utils/tournamentView';
import { courtNoun, usesCalls } from '../../../../utils/tournamentText';
import type { useRun } from '../useRun';
import { ClearDialog, VoidDialog } from './MatchDialogs';

interface MatchActionsProps {
    match: ViewMatch;
    tournament: Doc<'tournaments'>;
    teamA?: ViewTeam;
    teamB?: ViewTeam;
    busy: boolean;
    run: ReturnType<typeof useRun>['run'];
    onEdit: () => void;
}

// Tighter on phones, so three actions fit on one row
const quiet = 'min-h-11 px-2 sm:min-h-0 sm:px-3';

/** What can be done to a match besides typing its result: call, postpone, correct, take back. */
export const MatchActions: React.FC<MatchActionsProps> = ({ match, tournament, teamA, teamB, busy, run, onEdit }) => {
    const clear = useMutation(api.tournamentMatches.clearResult);
    const postpone = useMutation(api.tournamentMatches.setPostponed);
    const setVoid = useMutation(api.tournamentMatches.setVoid);
    const call = useMutation(api.tournamentCourts.call);
    const release = useMutation(api.tournamentCourts.release);
    const [asking, setAsking] = useState<'void' | 'clear' | null>(null);
    const id = match._id as Id<'tournamentMatches'>;
    const { one } = courtNoun(tournament);
    const known = Boolean(teamA && teamB);
    const running = isInPlay(match);
    const optional = !needsWinner(tournament, match.stage);
    const dialog = { match, teamA, teamB, busy, place: match.table ? `${one} ${match.table}` : undefined, onCancel: () => setAsking(null) };
    const closing = (work: Promise<{ ok: boolean }>) => void work.then(r => { if (r.ok) setAsking(null); });

    return (
        <>
            {match.status === 'played' && (
                <>
                    <Button size="sm" variant="ghost" className={quiet} disabled={busy} onClick={onEdit}><Pencil size={14} /> Corrigir</Button>
                    <Button size="sm" variant="ghost" disabled={busy} className={`${quiet} text-amber-300 hover:text-amber-200`} onClick={() => setAsking('clear')}><Undo2 size={14} /> Anular resultado</Button>
                </>
            )}
            {match.status === 'scheduled' && known && usesCalls(tournament) && (running
                ? <Button size="sm" variant="ghost" className={quiet} disabled={busy} onClick={() => void run(() => release({ id }), 'Chamada anulada: o jogo voltou à fila.')}><Undo2 size={14} /> Voltar à fila</Button>
                : <Button size="sm" variant="outline" className={quiet} disabled={busy} onClick={() => void run(() => call({ id }), n => `${one} ${n}: ${teamA?.name} contra ${teamB?.name}.`)}><Megaphone size={14} /> Chamar</Button>)}
            {match.status === 'scheduled' && known && (
                <Button size="sm" variant="ghost" className={quiet} disabled={busy} onClick={() => void run(() => postpone({ id, postponed: true }), 'Jogo adiado.')}><Pause size={14} /> Adiar</Button>
            )}
            {match.status === 'postponed' && (
                <Button size="sm" variant="outline" className={quiet} disabled={busy} onClick={() => void run(() => postpone({ id, postponed: false }), 'Jogo retomado: já pode lançar o resultado.')}><Play size={14} /> Retomar jogo</Button>
            )}
            {optional && (match.status === 'scheduled' || match.status === 'postponed') && known && (
                <Button size="sm" variant="ghost" disabled={busy} className={`${quiet} text-slate-400`} onClick={() => setAsking('void')}><Ban size={14} /> Não se joga</Button>
            )}
            {optional && match.status === 'void' && !teamA?.withdrawn && !teamB?.withdrawn && (
                <Button size="sm" variant="ghost" className={quiet} disabled={busy} onClick={() => void run(() => setVoid({ id, voided: false }), 'Jogo reposto: volta a estar por jogar.')}><RotateCcw size={14} /> Repor jogo</Button>
            )}
            {asking === 'void' && <VoidDialog {...dialog} onConfirm={() => closing(run(() => setVoid({ id, voided: true }), 'Jogo marcado como «Não se joga».'))} />}
            {asking === 'clear' && <ClearDialog {...dialog} onConfirm={() => closing(run(() => clear({ id }), 'Resultado anulado: o jogo volta a estar por jogar.'))} />}
        </>
    );
};

import React, { useMemo, useState } from 'react';
import { useMutation } from 'convex/react';
import { CheckCircle2, Coffee, Loader2, RotateCcw } from 'lucide-react';
import { Button, Modal } from '../../../components/ui/UIComponents';
import { CourtsPanel } from './matches/CourtsPanel';
import { MatchCard } from './matches/MatchCard';
import { NextDraws } from './NextDraws';
import { DrawPanel } from './DrawPanel';
import { api } from '../../../convex/_generated/api';
import type { Doc } from '../../../convex/_generated/dataModel';
import { isInPlay } from '../../../convex/lib/tournament/courts';
import { currentRound, isPending, roundsOf, type ViewMatch, type ViewTeam } from '../../../utils/tournamentView';
import { exemptText, usesCalls } from '../../../utils/tournamentText';
import { cn } from '../../../utils/cn';
import { useActiveChip } from '../../../hooks/useActiveChip';
import { useRun, type Notify } from './useRun';

interface MatchesViewProps {
    tournament: Doc<'tournaments'>;
    teams: ViewTeam[];
    matches: ViewMatch[];
    byId: Map<string, ViewTeam>;
    notify: Notify;
    onGoToTeams: () => void;
}

/**
 * The draw before it happens, and the rounds after: pick a round, type the
 * results table by table. Opens on the first round with matches left.
 */
export const MatchesView: React.FC<MatchesViewProps> = ({ tournament, teams, matches, byId, notify, onGoToTeams }) => {
    const reset = useMutation(api.tournamentMatches.reset);
    const { busy, run } = useRun(notify);
    const rounds = useMemo(() => roundsOf(matches, teams, tournament), [matches, teams, tournament]);
    const [picked, setPicked] = useState<string | null>(null);
    const [onlyPending, setOnlyPending] = useState(false);
    const [confirmReset, setConfirmReset] = useState(false);
    const round = rounds.find(r => r.key === picked) ?? currentRound(rounds);
    const results = matches.filter(m => m.status === 'played').length;
    const strip = useActiveChip<HTMLElement>(round?.key);

    if (tournament.status === 'setup' || !matches.length) {
        return <DrawPanel tournament={tournament} teams={teams} notify={notify} onGoToTeams={onGoToTeams} />;
    }

    const calls = usesCalls(tournament) && tournament.status === 'running';
    const listed = (round?.matches ?? []).filter(m => !onlyPending || isPending(m));
    // Matches on a court are in the panel above: two cards for the same result would only confuse
    const shown = listed.filter(m => !calls || !isInPlay(m));
    const above = listed.length - shown.length;
    const tableOptions = Math.max(tournament.tables ?? 0, round?.matches.length ?? 0, 1);

    return (
        <div className="space-y-5">
            <NextDraws tournament={tournament} teams={teams} matches={matches} notify={notify} place="matches" onDrawn={() => setPicked(null)} />
            {calls && <CourtsPanel tournament={tournament} matches={matches} byId={byId} notify={notify} />}
            <nav ref={strip} aria-label="Jornadas" className="no-scrollbar relative flex gap-2 overflow-x-auto pb-1">
                {rounds.map(r => (
                    <button
                        key={r.key}
                        type="button"
                        aria-current={r.key === round?.key ? 'true' : undefined}
                        onClick={() => setPicked(r.key)}
                        className={cn(
                            'flex shrink-0 items-center gap-1.5 rounded-xl border px-3 py-2 text-sm font-medium transition focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand-500',
                            r.key === round?.key ? 'border-brand-500 bg-brand-500/15 text-white' : 'border-white/10 text-slate-400 hover:text-white',
                        )}
                    >
                        {r.done && <CheckCircle2 size={14} className="text-emerald-400" aria-label="completa" />}
                        {r.label}
                    </button>
                ))}
            </nav>

            {round && (
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <h3 className="text-lg font-semibold text-white">{round.label}</h3>
                        <p className="text-sm text-slate-400">
                            {round.matches.filter(m => m.status === 'played').length} de {round.matches.filter(m => m.status !== 'void').length} com resultado
                            {round.resting.length > 0 && <> · <Coffee size={13} className="inline" aria-hidden="true" /> Folga: {round.resting.map(t => `${t.code} ${t.name}`).join(', ')}</>}
                        </p>
                        {round.exempt.length > 0 && <p className="mt-1 text-sm text-emerald-300/90">{exemptText(tournament, round)}</p>}
                    </div>
                    <label className="flex items-center gap-2 text-sm text-slate-300">
                        <input type="checkbox" checked={onlyPending} onChange={e => setOnlyPending(e.target.checked)} className="h-4 w-4 accent-brand-500" /> Só os que faltam
                    </label>
                </div>
            )}

            <div className="grid grid-cols-1 gap-3 xl:grid-cols-2">
                {shown.map(m => <MatchCard key={m._id} match={m} tournament={tournament} byId={byId} notify={notify} tableOptions={tableOptions} />)}
            </div>
            {above > 0 && <p className="text-xs text-slate-500">{above === 1 ? 'Mais 1 jogo desta ronda está' : `Mais ${above} jogos desta ronda estão`} a decorrer, em cima.</p>}
            {!shown.length && !above && <p className="rounded-2xl border border-dashed border-white/15 p-8 text-center text-sm text-slate-400">Todos os jogos desta jornada têm resultado.</p>}

            <div className="flex justify-end border-t border-white/10 pt-4">
                <Button size="sm" variant="ghost" className="text-red-300 hover:text-red-200" onClick={() => setConfirmReset(true)}><RotateCcw size={14} /> Refazer sorteio</Button>
            </div>

            {confirmReset && (
                <Modal
                    isOpen
                    onClose={() => setConfirmReset(false)}
                    icon={<RotateCcw size={20} />}
                    eyebrow="Sorteio"
                    title="Refazer o sorteio?"
                    description={results ? `Há ${results} ${results === 1 ? 'resultado lançado' : 'resultados lançados'}: são todos apagados. Imprima a classificação antes, se precisar.` : 'Os jogos são apagados e volta ao passo das equipas. Ainda não há resultados, mas as folhas das jornadas já impressas deixam de valer.'}
                    size="sm"
                    footer={
                        <div className="flex gap-3">
                            <Button variant="ghost" className="flex-1" onClick={() => setConfirmReset(false)} disabled={busy}>Cancelar</Button>
                            <Button className="flex-1 border-red-500/50 bg-red-600 hover:bg-red-500" disabled={busy} onClick={() => void run(() => reset({ tournamentId: tournament._id, discardResults: true }), 'Sorteio apagado. Reveja as equipas e sorteie de novo.').then(r => { if (r.ok) setConfirmReset(false); })}>
                                {busy ? <Loader2 size={16} className="animate-spin" /> : results ? `Apagar ${results} resultados` : 'Refazer'}
                            </Button>
                        </div>
                    }
                >
                    <p className="text-sm text-slate-400">As equipas, os pagamentos e as regras mantêm-se.</p>
                </Modal>
            )}
        </div>
    );
};

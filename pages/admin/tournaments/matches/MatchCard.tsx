import React, { useState } from 'react';
import { Check, Loader2, Trophy } from 'lucide-react';
import { Button } from '../../../../components/ui/UIComponents';
import type { Doc } from '../../../../convex/_generated/dataModel';
import { isInPlay } from '../../../../convex/lib/tournament/courts';
import { formatScore, type ViewMatch, type ViewTeam } from '../../../../utils/tournamentView';
import { teamSubtitle } from '../../../../utils/tournamentText';
import { cn } from '../../../../utils/cn';
import { useRun, type Notify } from '../useRun';
import { MatchActions } from './MatchActions';
import { MatchHeader } from './MatchHeader';
import { ScorePad } from './ScorePad';
import { padTarget, wonBy } from './scoreFields';
import { useScoreEntry } from './useScoreEntry';

interface MatchCardProps {
    match: ViewMatch;
    tournament: Doc<'tournaments'>;
    byId: Map<string, ViewTeam>;
    notify: Notify;
    /** Table numbers offered in the selector. */
    tableOptions: number;
}

type Side = 'A' | 'B';

const SCORE_INPUT = 'h-12 w-24 shrink-0 rounded-xl border border-slate-700 bg-slate-950/60 text-center text-2xl font-semibold tabular-nums text-white outline-hidden transition focus:border-brand-500 focus:ring-2 focus:ring-brand-500/40';

const TeamLabel: React.FC<{ team?: ViewTeam; winner?: boolean }> = ({ team, winner }) => (
    <div className="min-w-0 flex-1">
        {team ? (
            <>
                <div className="flex items-center gap-2">
                    <span className="shrink-0 rounded-md bg-brand-500/15 px-1.5 font-mono text-sm font-bold text-brand-300">{team.code}</span>
                    <span className={cn('truncate text-base text-white', winner ? 'font-bold' : 'font-medium')}>{team.name}</span>
                </div>
                <div className="truncate text-xs text-slate-500">{teamSubtitle(team)}</div>
            </>
        ) : <span className="italic text-slate-500">A definir</span>}
    </div>
);

function frame(match: ViewMatch, editing: boolean): string {
    if (match.status === 'played' && !editing) return 'border-emerald-500/20 bg-emerald-500/[0.04]';
    if (isInPlay(match)) return 'border-brand-500/50 bg-brand-500/[0.07]';
    if (match.status === 'postponed') return 'border-amber-500/30 bg-amber-500/[0.05]';
    if (match.status === 'void') return 'border-white/5 bg-white/[0.01] opacity-60';
    return 'border-white/10 bg-white/[0.03]';
}

/**
 * One match, its result entered in place. First to 13: tap who won, then the
 * other side's points. Otherwise the scores are typed; with a fixed total
 * (Sueca) the other side fills itself, and Enter jumps to the next table. A
 * saved result can be corrected or taken back, never silently half-saved.
 */
export const MatchCard: React.FC<MatchCardProps> = ({ match, tournament, byId, notify, tableOptions }) => {
    const { busy, run } = useRun(notify);
    const [wonSide, setWonSide] = useState<Side | null>(null);
    const teams = { A: match.teamA ? byId.get(match.teamA) : undefined, B: match.teamB ? byId.get(match.teamB) : undefined };
    const entry = useScoreEntry({ match, tournament, notify, run, codes: { A: teams.A?.code, B: teams.B?.code } });
    const { editing, scores, ready, problem, needsTieBreak } = entry;
    const open = Boolean((match.status === 'scheduled' || editing) && teams.A && teams.B);
    const target = padTarget(tournament, match);
    const { fixedTotal } = tournament.scoring;

    const pick = async (won: number, lost: number) => {
        const result = wonSide === 'A' ? { scoreA: won, scoreB: lost } : { scoreA: lost, scoreB: won };
        if (await entry.send(result)) setWonSide(null);
    };

    return (
        <article className={cn('rounded-2xl border p-4 transition', frame(match, editing))}>
            <MatchHeader match={match} tournament={tournament} tableOptions={tableOptions} busy={busy} run={run} />

            <form noValidate onSubmit={e => { e.preventDefault(); void entry.save(e.currentTarget.querySelector('input')); }} className="space-y-2">
                {(['A', 'B'] as const).map(side => {
                    const won = wonBy(match, side);
                    return (
                        <div key={side} className="flex items-center gap-3">
                            <TeamLabel team={teams[side]} winner={won} />
                            {open && target !== undefined && (
                                <Button type="button" size="sm" variant="outline" disabled={busy} className="min-h-12 shrink-0" aria-label={`Ganhou ${teams[side]?.name}`} onClick={() => setWonSide(side)}><Trophy size={14} /> Ganhou</Button>
                            )}
                            {open ? (
                                <input
                                    data-score={side}
                                    aria-label={`${tournament.scoreLabel} de ${teams[side]?.name}`}
                                    inputMode="numeric"
                                    autoComplete="off"
                                    value={scores[side]}
                                    onChange={e => entry.type(side, e.target.value)}
                                    className={cn(SCORE_INPUT, target !== undefined && 'hidden w-20 sm:block', entry.autoSide !== null && entry.autoSide !== side && 'text-slate-400')}
                                />
                            ) : (
                                <span className={cn('min-w-16 text-right text-3xl font-bold tabular-nums', won ? 'text-emerald-300' : 'text-white')}>{formatScore(side === 'A' ? match.scoreA : match.scoreB)}</span>
                            )}
                        </div>
                    );
                })}
                <button type="submit" hidden aria-hidden="true" tabIndex={-1} />
            </form>

            {open && needsTieBreak && (
                <fieldset className="mt-3 flex flex-wrap items-center gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-100">
                    <legend className="sr-only">Quem passa</legend>
                    Empate: quem ganhou o desempate?
                    {(['A', 'B'] as const).map(side => (
                        <label key={side} className="flex items-center gap-2"><input type="radio" name={`w-${match._id}`} checked={entry.winner === side} onChange={() => entry.setWinner(side)} className="accent-brand-500" /> {teams[side]?.name}</label>
                    ))}
                </fieldset>
            )}
            {open && problem && !needsTieBreak && <p role="alert" className="mt-2 text-xs text-red-300">{problem}</p>}
            {open && fixedTotal !== undefined && !ready && <p className="mt-2 text-xs text-slate-500">Escreva os pontos de uma equipa: a outra fica com o resto até {fixedTotal}.</p>}

            <footer className="mt-3 flex flex-wrap justify-end gap-2">
                {editing && <Button size="sm" variant="ghost" onClick={() => entry.setEditing(false)} disabled={busy}>Cancelar</Button>}
                {open && (
                    <Button size="sm" className={cn(target !== undefined && 'hidden sm:inline-flex')} disabled={busy || !ready || Boolean(problem)} onClick={e => void entry.save(e.currentTarget.closest('article')?.querySelector('input') ?? null)}>
                        {busy ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />} Guardar resultado
                    </Button>
                )}
                {!editing && <MatchActions match={match} tournament={tournament} teamA={teams.A} teamB={teams.B} busy={busy} run={run} onEdit={entry.startEdit} />}
            </footer>
            {wonSide && target !== undefined && (
                <ScorePad
                    winner={teams[wonSide]?.name ?? ''}
                    loser={teams[wonSide === 'A' ? 'B' : 'A']?.name ?? ''}
                    target={target}
                    timed={Boolean(tournament.timeLimitMinutes)}
                    busy={busy}
                    onPick={(won, lost) => void pick(won, lost)}
                    onClose={() => setWonSide(null)}
                />
            )}
        </article>
    );
};

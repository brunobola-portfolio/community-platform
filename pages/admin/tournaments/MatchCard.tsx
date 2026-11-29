import React, { useState } from 'react';
import { useMutation } from 'convex/react';
import { Ban, Check, Loader2, Pause, Pencil, Play, RotateCcw, Undo2 } from 'lucide-react';
import { Button } from '../../../components/ui/UIComponents';
import { api } from '../../../convex/_generated/api';
import type { Doc, Id } from '../../../convex/_generated/dataModel';
import { complementScore, resultError } from '../../../convex/lib/tournament/rules';
import { formatScore, statusLabel, type ViewMatch, type ViewTeam } from '../../../utils/tournamentView';
import { cn } from '../../../utils/cn';
import { ConfirmAction } from './ConfirmAction';
import { useRun, type Notify } from './useRun';

interface MatchCardProps {
    match: ViewMatch;
    tournament: Doc<'tournaments'>;
    byId: Map<string, ViewTeam>;
    notify: Notify;
    /** Table numbers offered in the selector. */
    tableOptions: number;
}

const SCORE_INPUT = 'h-12 w-24 shrink-0 rounded-xl border border-slate-700 bg-slate-950/60 text-center text-2xl font-semibold tabular-nums text-white outline-hidden transition focus:border-brand-500 focus:ring-2 focus:ring-brand-500/40';

/**
 * The first score box of the next match on screen, looked up before saving:
 * once saved, this card loses its boxes and could no longer say where it was.
 */
function nextScoreInput(from: HTMLElement | null): HTMLInputElement | undefined {
    const inputs = [...document.querySelectorAll<HTMLInputElement>('input[data-score="A"]')];
    if (!from) return inputs[0];
    return inputs.find(i => from !== i && Boolean(from.compareDocumentPosition(i) & Node.DOCUMENT_POSITION_FOLLOWING) && !from.closest('article')?.contains(i));
}

const TeamLabel: React.FC<{ team?: ViewTeam; winner?: boolean }> = ({ team, winner }) => (
    <div className="min-w-0 flex-1">
        {team ? (
            <>
                <div className="flex items-center gap-2">
                    <span className="shrink-0 rounded-md bg-brand-500/15 px-1.5 font-mono text-sm font-bold text-brand-300">{team.code}</span>
                    <span className={cn('truncate text-base text-white', winner ? 'font-bold' : 'font-medium')}>{team.name}</span>
                </div>
                <div className="truncate text-xs text-slate-500">{team.players.join(' · ')}</div>
            </>
        ) : <span className="italic text-slate-500">A definir</span>}
    </div>
);

/**
 * One match, typed in place. With a fixed total (Sueca) the other side fills
 * itself; Enter saves and jumps to the next table. A saved result can be
 * corrected or taken back, never silently half-saved.
 */
export const MatchCard: React.FC<MatchCardProps> = ({ match, tournament, byId, notify, tableOptions }) => {
    const record = useMutation(api.tournamentMatches.recordResult);
    const clear = useMutation(api.tournamentMatches.clearResult);
    const postpone = useMutation(api.tournamentMatches.setPostponed);
    const setVoid = useMutation(api.tournamentMatches.setVoid);
    const setTable = useMutation(api.tournamentMatches.setTable);
    const { busy, run } = useRun(notify);
    const [editing, setEditing] = useState(false);
    const [a, setA] = useState('');
    const [b, setB] = useState('');
    const [autoSide, setAutoSide] = useState<'A' | 'B' | null>(null);
    const [winner, setWinner] = useState<'A' | 'B' | undefined>(undefined);
    const [confirmClear, setConfirmClear] = useState(false);
    const [confirmVoid, setConfirmVoid] = useState(false);
    const id = match._id as Id<'tournamentMatches'>;
    const teamA = match.teamA ? byId.get(match.teamA) : undefined;
    const teamB = match.teamB ? byId.get(match.teamB) : undefined;
    const knockout = match.stage === 'knockout';
    const open = (match.status === 'scheduled' || editing) && teamA && teamB;
    const scoreA = a === '' ? NaN : Number(a);
    const scoreB = b === '' ? NaN : Number(b);
    const ready = a !== '' && b !== '';
    const problem = ready ? resultError(tournament.scoring, { scoreA, scoreB, winner }, knockout) : null;
    const levelKnockout = knockout && ready && scoreA === scoreB;

    const type = (side: 'A' | 'B', value: string) => {
        const clean = value.replace(/[^\d]/g, '').slice(0, 4);
        if (side === 'A') setA(clean); else setB(clean);
        // With a fixed total the other box always follows: two numbers that must add up
        // to 600 have only one free value, so a correction never leaves a stale sum
        if (tournament.scoring.fixedTotal === undefined) return;
        const complement = clean === '' ? null : complementScore(tournament.scoring, Number(clean));
        if (complement === null) return;
        if (side === 'A') setB(String(complement)); else setA(String(complement));
        setAutoSide(side);
    };

    const startEdit = () => {
        setA(match.scoreA !== undefined ? String(match.scoreA) : '');
        setB(match.scoreB !== undefined ? String(match.scoreB) : '');
        setWinner(match.winner && match.scoreA === match.scoreB ? (match.winner === match.teamA ? 'A' : 'B') : undefined);
        setAutoSide(null);
        setEditing(true);
    };

    const save = async (from: HTMLElement | null) => {
        if (!ready || problem) { if (problem) notify(problem, 'error'); return; }
        const next = nextScoreInput(from);
        const done = await run(() => record({ id, scoreA, scoreB, winner: levelKnockout ? winner : undefined }), `Resultado guardado: ${teamA?.code} ${scoreA} – ${scoreB} ${teamB?.code}.`);
        if (done.ok) { setEditing(false); setA(''); setB(''); setWinner(undefined); requestAnimationFrame(() => next?.focus()); }
    };

    const won = (side: 'A' | 'B') => (match.status === 'played' || (match.status === 'void' && Boolean(match.winner))) && (knockout ? match.winner === (side === 'A' ? match.teamA : match.teamB) : side === 'A' ? (match.scoreA ?? 0) > (match.scoreB ?? 0) : (match.scoreB ?? 0) > (match.scoreA ?? 0));

    return (
        <article className={cn('rounded-2xl border p-4 transition', match.status === 'played' && !editing ? 'border-emerald-500/20 bg-emerald-500/[0.04]' : match.status === 'postponed' ? 'border-amber-500/30 bg-amber-500/[0.05]' : match.status === 'void' ? 'border-white/5 bg-white/[0.01] opacity-60' : 'border-white/10 bg-white/[0.03]')}>
            <header className="mb-3 flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2">
                    {match.group && <span className="rounded-full bg-white/10 px-2 py-0.5 font-semibold text-slate-300">Grupo {match.group}</span>}
                    {match.thirdPlace && <span className="rounded-full bg-white/10 px-2 py-0.5 font-semibold text-slate-300">3.º e 4.º lugar</span>}
                    <label className="flex items-center gap-1 text-slate-400">
                        Mesa
                        <select aria-label="Mesa" value={match.table ?? 0} disabled={busy || match.status === 'void'} onChange={e => void run(() => setTable({ id, table: Number(e.target.value) }))} className="rounded-md border border-white/10 bg-slate-950 px-1 py-0.5 text-slate-200">
                            <option value={0}>—</option>
                            {Array.from({ length: tableOptions }, (_, i) => <option key={i + 1} value={i + 1}>{i + 1}</option>)}
                        </select>
                    </label>
                </div>
                <span className={cn('rounded-full px-2 py-0.5 font-semibold', match.status === 'played' ? 'bg-emerald-500/15 text-emerald-300' : match.status === 'postponed' ? 'bg-amber-500/15 text-amber-300' : 'bg-white/10 text-slate-400')}>{statusLabel(match)}</span>
            </header>

            <form noValidate onSubmit={e => { e.preventDefault(); void save(e.currentTarget.querySelector('input')); }} className="space-y-2">
                {(['A', 'B'] as const).map(side => {
                    const team = side === 'A' ? teamA : teamB;
                    const value = side === 'A' ? a : b;
                    const saved = side === 'A' ? match.scoreA : match.scoreB;
                    return (
                        <div key={side} className="flex items-center gap-3">
                            <TeamLabel team={team} winner={won(side)} />
                            {open ? (
                                <input
                                    data-score={side}
                                    aria-label={`${tournament.scoreLabel} de ${team?.name}`}
                                    inputMode="numeric"
                                    autoComplete="off"
                                    value={value}
                                    onChange={e => type(side, e.target.value)}
                                    className={cn(SCORE_INPUT, autoSide !== null && autoSide !== side && 'text-slate-400')}
                                />
                            ) : (
                                <span className={cn('min-w-16 text-right text-3xl font-bold tabular-nums', won(side) ? 'text-emerald-300' : 'text-white')}>{formatScore(saved)}</span>
                            )}
                        </div>
                    );
                })}
                <button type="submit" hidden aria-hidden="true" tabIndex={-1} />
            </form>

            {open && levelKnockout && (
                <fieldset className="mt-3 flex flex-wrap items-center gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-100">
                    <legend className="sr-only">Quem passa</legend>
                    Empate: quem ganhou o desempate?
                    {(['A', 'B'] as const).map(side => (
                        <label key={side} className="flex items-center gap-2"><input type="radio" name={`w-${match._id}`} checked={winner === side} onChange={() => setWinner(side)} className="accent-brand-500" /> {(side === 'A' ? teamA : teamB)?.name}</label>
                    ))}
                </fieldset>
            )}
            {open && problem && !levelKnockout && <p role="alert" className="mt-2 text-xs text-red-300">{problem}</p>}
            {open && tournament.scoring.fixedTotal !== undefined && !ready && <p className="mt-2 text-xs text-slate-500">Escreva os pontos de uma equipa: a outra fica com o resto até {tournament.scoring.fixedTotal}.</p>}

            <footer className="mt-3 flex flex-wrap justify-end gap-2">
                {open && (
                    <>
                        {editing && <Button size="sm" variant="ghost" onClick={() => setEditing(false)} disabled={busy}>Cancelar</Button>}
                        <Button size="sm" disabled={busy || !ready || Boolean(problem)} onClick={e => void save(e.currentTarget.closest('article')?.querySelector('input') ?? null)}>
                            {busy ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />} Guardar resultado
                        </Button>
                    </>
                )}
                {match.status === 'played' && !editing && (
                    <>
                        <Button size="sm" variant="ghost" disabled={busy} onClick={startEdit}><Pencil size={14} /> Corrigir</Button>
                        <Button size="sm" variant="ghost" disabled={busy} className="text-amber-300 hover:text-amber-200" onClick={() => setConfirmClear(true)}><Undo2 size={14} /> Anular resultado</Button>
                    </>
                )}
                {match.status === 'scheduled' && !editing && teamA && teamB && (
                    <Button size="sm" variant="ghost" disabled={busy} onClick={() => void run(() => postpone({ id, postponed: true }), 'Jogo adiado.')}><Pause size={14} /> Adiar</Button>
                )}
                {match.status === 'postponed' && (
                    <Button size="sm" variant="outline" disabled={busy} onClick={() => void run(() => postpone({ id, postponed: false }), 'Jogo retomado: já pode lançar o resultado.')}><Play size={14} /> Retomar jogo</Button>
                )}
                {!knockout && (match.status === 'scheduled' || match.status === 'postponed') && !editing && teamA && teamB && (
                    <Button size="sm" variant="ghost" disabled={busy} className="text-slate-400" onClick={() => setConfirmVoid(true)}><Ban size={14} /> Não se joga</Button>
                )}
                {!knockout && match.status === 'void' && !teamA?.withdrawn && !teamB?.withdrawn && (
                    <Button size="sm" variant="ghost" disabled={busy} onClick={() => void run(() => setVoid({ id, voided: false }), 'Jogo reposto: volta a estar por jogar.')}><RotateCcw size={14} /> Repor jogo</Button>
                )}
            </footer>
            {confirmVoid && (
                <ConfirmAction
                    icon={<Ban size={20} />}
                    eyebrow={match.table ? `Mesa ${match.table}` : 'Jogo'}
                    title="Este jogo não se vai jogar?"
                    description={`${teamA?.name} contra ${teamB?.name} fica como «Não se joga»: não conta pontos para ninguém e deixa de impedir o fim do torneio.`}
                    confirmLabel="Não se joga"
                    tone="warning"
                    busy={busy}
                    onCancel={() => setConfirmVoid(false)}
                    onConfirm={() => void run(() => setVoid({ id, voided: true }), 'Jogo marcado como «Não se joga».').then(r => { if (r.ok) setConfirmVoid(false); })}
                >
                    <p className="text-sm text-slate-400">Se uma equipa saiu do torneio, use antes <b className="text-slate-200">Desistiu</b> em Equipas: anula todos os jogos dela de uma vez.</p>
                </ConfirmAction>
            )}
            {confirmClear && (
                <ConfirmAction
                    icon={<Undo2 size={20} />}
                    eyebrow={match.table ? `Mesa ${match.table}` : 'Resultado'}
                    title="Anular este resultado?"
                    description={`${teamA?.name} ${formatScore(match.scoreA)} – ${formatScore(match.scoreB)} ${teamB?.name}. O jogo volta a «Por jogar» e sai da classificação, no site e no televisor.`}
                    confirmLabel="Anular resultado"
                    tone="warning"
                    busy={busy}
                    onCancel={() => setConfirmClear(false)}
                    onConfirm={() => void run(() => clear({ id }), 'Resultado anulado: o jogo volta a estar por jogar.').then(r => { if (r.ok) setConfirmClear(false); })}
                >
                    <p className="text-sm text-slate-400">Para trocar só os números, feche e use <b className="text-slate-200">Corrigir</b>.</p>
                </ConfirmAction>
            )}
        </article>
    );
};

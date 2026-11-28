import React, { useMemo, useState } from 'react';
import { Coffee } from 'lucide-react';
import { cn } from '../../utils/cn';
import { useActiveChip } from '../../hooks/useActiveChip';
import { currentRound, statusLabel, formatScore, roundsOf, type ViewMatch, type ViewTeam } from '../../utils/tournamentView';

interface PublicRoundsProps {
    teams: ViewTeam[];
    matches: ViewMatch[];
    byId: Map<string, ViewTeam>;
    scoreLabel: string;
    large?: boolean;
    /** Screen mode picks the round itself and hides the selector. */
    fixedRoundKey?: string;
}

const Line: React.FC<{ team?: ViewTeam; score?: number; won: boolean; large: boolean }> = ({ team, score, won, large }) => (
    <div className="flex items-center justify-between gap-3">
        <span className={cn('flex min-w-0 items-center gap-2', won ? 'font-bold text-slate-900 dark:text-white' : 'text-slate-700 dark:text-slate-300')}>
            <span className={cn('shrink-0 rounded-md bg-brand-600/15 font-mono font-bold text-brand-700 dark:text-brand-300', large ? 'px-2 text-xl' : 'px-1.5 text-xs')}>{team?.code ?? '?'}</span>
            <span className={cn('truncate', large && 'text-2xl')}>{team?.name ?? 'A definir'}</span>
        </span>
        <span className={cn('tabular-nums', won ? 'font-bold text-slate-900 dark:text-white' : 'text-slate-600 dark:text-slate-400', large ? 'text-3xl' : 'text-lg')}>{formatScore(score)}</span>
    </div>
);

/** Rounds for the public: who plays whom, at which table, and the score once it is in. */
export const PublicRounds: React.FC<PublicRoundsProps> = ({ teams, matches, byId, scoreLabel, large = false, fixedRoundKey }) => {
    const rounds = useMemo(() => roundsOf(matches, teams), [matches, teams]);
    const [picked, setPicked] = useState<string | null>(null);
    const round = rounds.find(r => r.key === (fixedRoundKey ?? picked)) ?? currentRound(rounds);
    const strip = useActiveChip<HTMLElement>(round?.key);
    if (!round) return <p className="text-slate-600 dark:text-slate-400">Os jogos aparecem aqui depois do sorteio.</p>;

    return (
        <div className="space-y-4">
            {!fixedRoundKey && (
                <nav ref={strip} aria-label="Jornadas" className="no-scrollbar relative flex gap-2 overflow-x-auto pb-1">
                    {rounds.map(r => (
                        <button key={r.key} type="button" aria-current={r.key === round.key ? 'true' : undefined} onClick={() => setPicked(r.key)} className={cn('shrink-0 rounded-xl border px-3 py-1.5 text-sm font-medium transition focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand-500', r.key === round.key ? 'border-brand-600 bg-brand-600 text-white' : 'border-slate-200 text-slate-600 hover:border-brand-400 dark:border-white/10 dark:text-slate-300')}>
                            {r.label}
                        </button>
                    ))}
                </nav>
            )}
            <div className={cn('grid gap-3', large ? 'lg:grid-cols-2' : 'sm:grid-cols-2')}>
                {round.matches.map(m => {
                    const decided = m.status === 'played' || (m.status === 'void' && Boolean(m.winner));
                    const winA = decided && (m.winner ? m.winner === m.teamA : (m.scoreA ?? 0) > (m.scoreB ?? 0));
                    const winB = decided && (m.winner ? m.winner === m.teamB : (m.scoreB ?? 0) > (m.scoreA ?? 0));
                    return (
                        <article key={m._id} aria-label={`${byId.get(m.teamA ?? '')?.name ?? 'A definir'} contra ${byId.get(m.teamB ?? '')?.name ?? 'A definir'}`} className={cn('rounded-2xl border bg-white p-4 dark:bg-white/[0.03]', m.status === 'played' ? 'border-slate-200 dark:border-white/10' : 'border-dashed border-slate-300 dark:border-white/15', m.status === 'void' && !m.winner && 'opacity-50')}>
                            <div className={cn('mb-2 flex justify-between font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400', large ? 'text-sm' : 'text-[11px]')}>
                                <span>{m.table ? `Mesa ${m.table}` : ''}{m.group ? ` · Grupo ${m.group}` : ''}{m.thirdPlace ? '3.º e 4.º lugar' : ''}</span>
                                <span>{m.status === 'played' ? scoreLabel : statusLabel(m)}</span>
                            </div>
                            <div className="space-y-1.5">
                                <Line team={m.teamA ? byId.get(m.teamA) : undefined} score={m.scoreA} won={winA} large={large} />
                                <Line team={m.teamB ? byId.get(m.teamB) : undefined} score={m.scoreB} won={winB} large={large} />
                            </div>
                        </article>
                    );
                })}
            </div>
            {round.resting.length > 0 && (
                <p className={cn('flex items-center gap-2 text-slate-600 dark:text-slate-400', large ? 'text-xl' : 'text-sm')}>
                    <Coffee size={large ? 20 : 14} aria-hidden="true" /> Folga: {round.resting.map(t => `${t.code} ${t.name}`).join(', ')}
                </p>
            )}
        </div>
    );
};

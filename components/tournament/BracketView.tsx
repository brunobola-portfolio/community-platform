import React from 'react';
import { Trophy } from 'lucide-react';
import { cn } from '../../utils/cn';
import { knockoutRoundTotal, roundName } from '../../convex/lib/tournament/bracket';
import { formatScore, type ViewMatch, type ViewTeam } from '../../utils/tournamentView';

interface BracketViewProps {
    matches: ViewMatch[];
    teams: Map<string, ViewTeam>;
    /** The main bracket, or the one of the consolation. */
    stage?: 'knockout' | 'consolation';
    /** Backoffice: clicking a match opens it for the result. */
    onSelect?: (match: ViewMatch) => void;
    large?: boolean;
}

interface SideProps {
    teamId?: string;
    score?: number;
    won: boolean;
    teams: Map<string, ViewTeam>;
    waiting: string;
    large: boolean;
}

const Side: React.FC<SideProps> = ({ teamId, score, won, teams, waiting, large }) => {
    const team = teamId ? teams.get(teamId) : undefined;
    return (
        <div className={cn('flex items-center justify-between gap-2 px-3', large ? 'py-2.5 text-lg' : 'py-1.5 text-sm', won && 'font-bold')}>
            <span className={cn('flex min-w-0 items-center gap-2', team ? 'text-slate-900 dark:text-white' : 'italic text-slate-400')}>
                {team && <span className="shrink-0 rounded bg-brand-600/15 px-1 font-mono text-xs font-bold text-brand-700 dark:text-brand-300">{team.code}</span>}
                <span className="truncate">{team ? team.name : waiting}</span>
                {won && <Trophy size={large ? 16 : 13} className="shrink-0 text-amber-500" aria-label="Passa" />}
            </span>
            <span className="tabular-nums text-slate-700 dark:text-slate-200">{formatScore(score)}</span>
        </div>
    );
};

/**
 * The knockout bracket, one column per round and the 3rd place match under
 * the final. Byes are left out: their team already waits in round two. A
 * round still to be drawn keeps its column, so the way to the final shows.
 */
export const BracketView: React.FC<BracketViewProps> = ({ matches, teams, stage = 'knockout', onSelect, large = false }) => {
    const knockout = matches.filter((m) => m.stage === stage);
    const total = knockoutRoundTotal(knockout);
    if (!total) return null;
    const columns = Array.from({ length: total }, (_, i) => i + 1);
    return (
        <div className="custom-scrollbar overflow-x-auto pb-2">
            <div className="flex min-w-max gap-4">
                {columns.map((round) => {
                    const inRound = knockout.filter((m) => m.round === round && m.status !== 'bye').sort((a, b) => Number(Boolean(a.thirdPlace)) - Number(Boolean(b.thirdPlace)) || a.slot - b.slot);
                    return (
                        <section key={round} aria-label={roundName(round, total)} className={cn('flex flex-col justify-around gap-3', large ? 'w-80' : 'w-60')}>
                            <h4 className="text-center text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">{roundName(round, total)}</h4>
                            {!inRound.length && <p className="rounded-xl border border-dashed border-slate-300 px-3 py-4 text-center text-sm italic text-slate-500 dark:border-white/15 dark:text-slate-400">Por sortear</p>}
                            {inRound.map((m) => {
                                const card = (
                                    <>
                                        {m.thirdPlace && <div className="border-b border-slate-200 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:border-white/10">{roundName(round, total, true)}</div>}
                                        <Side teamId={m.teamA} score={m.scoreA} won={!!m.winner && m.winner === m.teamA} teams={teams} waiting="A definir" large={large} />
                                        <div className="border-t border-slate-100 dark:border-white/5" />
                                        <Side teamId={m.teamB} score={m.scoreB} won={!!m.winner && m.winner === m.teamB} teams={teams} waiting="A definir" large={large} />
                                    </>
                                );
                                const frame = cn('w-full overflow-hidden rounded-xl border text-left', m.status === 'played' || m.status === 'void' ? 'border-slate-200 bg-white dark:border-white/10 dark:bg-white/[0.04]' : 'border-dashed border-slate-300 bg-slate-50 dark:border-white/15 dark:bg-white/[0.02]');
                                return onSelect && m.teamA && m.teamB ? (
                                    <button key={m._id} type="button" onClick={() => onSelect(m)} className={cn(frame, 'transition hover:border-brand-500 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand-500')}>
                                        {card}
                                    </button>
                                ) : (
                                    <div key={m._id} className={frame}>{card}</div>
                                );
                            })}
                        </section>
                    );
                })}
            </div>
        </div>
    );
};

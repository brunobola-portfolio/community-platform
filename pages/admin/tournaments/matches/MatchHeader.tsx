import React from 'react';
import { useMutation } from 'convex/react';
import { ChevronDown } from 'lucide-react';
import { api } from '../../../../convex/_generated/api';
import type { Doc, Id } from '../../../../convex/_generated/dataModel';
import { isInPlay } from '../../../../convex/lib/tournament/courts';
import { SIDE_LABEL, isSideStage } from '../../../../convex/lib/tournament/rules';
import { MatchClock } from '../../../../components/tournament/MatchClock';
import { statusLabel, type ViewMatch } from '../../../../utils/tournamentView';
import { poolName, courtNoun } from '../../../../utils/tournamentText';
import { cn } from '../../../../utils/cn';
import type { useRun } from '../useRun';

interface MatchHeaderProps {
    match: ViewMatch;
    tournament: Doc<'tournaments'>;
    /** Court numbers offered in the selector. */
    tableOptions: number;
    busy: boolean;
    run: ReturnType<typeof useRun>['run'];
}

const TAG = 'rounded-full bg-white/10 px-2 py-0.5 font-semibold text-slate-300';

/** Where the match is played, how long it has been going and where it stands. */
export const MatchHeader: React.FC<MatchHeaderProps> = ({ match, tournament, tableOptions, busy, run }) => {
    const setTable = useMutation(api.tournamentMatches.setTable);
    const { one } = courtNoun(tournament);
    const running = isInPlay(match);
    // Handed out as they become free: a number only means something once the match was called
    const choosable = !tournament.freeTables || match.table !== undefined;
    return (
        <header className="mb-3 flex items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-2">
                {match.group && <span className={TAG}>{poolName(tournament, match.group)}</span>}
                {match.stage === 'knockout' && tournament.consolation && <span className={TAG}>Principal</span>}
                {isSideStage(match.stage) && <span className={TAG}>{SIDE_LABEL[match.stage]}</span>}
                {match.thirdPlace && <span className={TAG}>3.º e 4.º lugar</span>}
                {choosable && (
                    <label className="flex items-center gap-1 text-slate-400">
                        {one}
                        <span className="relative">
                            <select
                                aria-label={one}
                                value={match.table ?? 0}
                                disabled={busy || match.status === 'void'}
                                onChange={e => void run(() => setTable({ id: match._id as Id<'tournamentMatches'>, table: Number(e.target.value) }))}
                                className="min-h-8 appearance-none rounded-md border border-white/10 bg-slate-950 py-0.5 pl-2 pr-6 text-slate-200 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand-500 max-md:min-h-10"
                            >
                                {!running && <option value={0}>—</option>}
                                {Array.from({ length: Math.max(tableOptions, match.table ?? 0) }, (_, i) => <option key={i + 1} value={i + 1}>{i + 1}</option>)}
                            </select>
                            <ChevronDown size={14} aria-hidden="true" className="pointer-events-none absolute right-1.5 top-1/2 -translate-y-1/2 text-slate-400" />
                        </span>
                    </label>
                )}
            </div>
            {running && match.startedAt !== undefined
                ? <MatchClock startedAt={match.startedAt} limitMinutes={tournament.timeLimitMinutes} />
                : <span className={cn('rounded-full px-2 py-0.5 font-semibold', match.status === 'played' ? 'bg-emerald-500/15 text-emerald-300' : match.status === 'postponed' ? 'bg-amber-500/15 text-amber-300' : 'bg-white/10 text-slate-400')}>{statusLabel(match)}</span>}
        </header>
    );
};

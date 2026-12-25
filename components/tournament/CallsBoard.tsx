import React from 'react';
import { inPlay, nextUp } from '../../convex/lib/tournament/courts';
import { cn } from '../../utils/cn';
import { courtNoun } from '../../utils/tournamentText';
import { teamLabel, type ViewMatch, type ViewTeam, type ViewTournament } from '../../utils/tournamentView';
import { MatchClock } from './MatchClock';

interface CallsBoardProps {
    tournament: ViewTournament;
    matches: ViewMatch[];
    byId: Map<string, ViewTeam>;
    /** Big type for the screen at the venue. */
    large?: boolean;
}

const nameOf = (byId: Map<string, ViewTeam>, id: string | undefined) => {
    const team = id ? byId.get(id) : undefined;
    return team ? teamLabel(team) : 'A definir';
};

/**
 * Who goes to which court: the number first and biggest, because that is what
 * people look for from across the room, then the two teams and the clock.
 */
export const CallsBoard: React.FC<CallsBoardProps> = ({ tournament, matches, byId, large = false }) => {
    const playing = inPlay(matches);
    const next = tournament.freeTables ? nextUp(matches, large ? 4 : 3) : [];
    const { one } = courtNoun(tournament);
    if (!playing.length && !next.length) return null;
    const crowded = playing.length > 6;
    // Whole names where the screen can scroll; on the TV a long one must not push the others off it
    const name = large ? 'block break-words lg:truncate' : 'block truncate';
    return (
        <div className={large ? 'space-y-8' : 'space-y-3'}>
            <ul className={cn('grid', large ? cn('grid-cols-1 gap-4', crowded ? 'lg:grid-cols-3' : 'lg:grid-cols-2') : 'grid-cols-1 gap-3 sm:grid-cols-2')}>
                {playing.map(m => (
                    <li key={m._id} className={cn('flex items-center rounded-2xl border border-brand-500/40 bg-brand-500/[0.07]', large ? 'gap-4 p-4 lg:gap-6 lg:p-5' : 'gap-4 p-3')}>
                        <span className={cn('flex shrink-0 flex-col items-center rounded-xl bg-brand-600 font-bold text-white', large ? 'min-w-20 px-3 py-2 lg:min-w-28 lg:px-4' : 'min-w-16 px-3 py-1.5')}>
                            <span className={cn('font-semibold uppercase tracking-wider', large ? 'text-xs lg:text-base' : 'text-[11px]')}>{one}</span>
                            <span className={cn('tabular-nums leading-none', large ? 'text-4xl lg:text-6xl' : 'text-2xl')}>{m.table ?? '–'}</span>
                        </span>
                        {/* On a phone the clock goes under the names: beside them it left no room for either */}
                        <span className={cn('flex min-w-0 flex-1', large ? 'flex-col items-start gap-2 sm:flex-row sm:items-center sm:gap-4 lg:gap-6' : 'items-center gap-4')}>
                            <span className={cn('min-w-0 font-semibold text-slate-900 dark:text-white', large ? cn('w-full sm:w-auto sm:flex-1', crowded ? 'text-xl lg:text-2xl' : 'text-xl sm:text-2xl lg:text-3xl') : 'flex-1 text-base')}>
                                <span className={name}>{nameOf(byId, m.teamA)}</span>
                                <span className={name}><span className="mr-2 font-normal text-slate-500 dark:text-slate-400">×</span>{nameOf(byId, m.teamB)}</span>
                            </span>
                            {m.startedAt !== undefined && <MatchClock startedAt={m.startedAt} limitMinutes={tournament.timeLimitMinutes} large={large && !crowded} />}
                        </span>
                    </li>
                ))}
            </ul>
            {next.length > 0 && (
                <div className={cn('text-slate-700 dark:text-slate-300', large ? 'text-lg lg:text-2xl' : 'text-sm')}>
                    <span className="font-semibold text-slate-900 dark:text-white">A seguir, estejam prontos:</span>
                    <ul className={cn('mt-1', large && 'mt-3 grid gap-x-10 gap-y-2 lg:grid-cols-2')}>
                        {next.map(m => <li key={m._id} className={name}>{nameOf(byId, m.teamA)} × {nameOf(byId, m.teamB)}</li>)}
                    </ul>
                </div>
            )}
        </div>
    );
};

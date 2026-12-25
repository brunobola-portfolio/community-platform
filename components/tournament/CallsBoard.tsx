import React from 'react';
import { inPlay, readyMatches } from '../../convex/lib/tournament/courts';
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
    const next = tournament.freeTables ? readyMatches(matches).slice(0, large ? 4 : 3) : [];
    const { one } = courtNoun(tournament);
    if (!playing.length && !next.length) return null;
    const crowded = playing.length > 6;
    return (
        <div className={large ? 'space-y-8' : 'space-y-3'}>
            <ul className={cn('grid', large ? cn('gap-4', crowded ? 'grid-cols-3' : 'grid-cols-2') : 'gap-3 sm:grid-cols-2')}>
                {playing.map(m => (
                    <li key={m._id} className={cn('flex items-center rounded-2xl border border-brand-500/40 bg-brand-500/[0.07]', large ? 'gap-6 p-5' : 'gap-4 p-3')}>
                        <span className={cn('flex shrink-0 flex-col items-center rounded-xl bg-brand-600 font-bold text-white', large ? 'min-w-28 px-4 py-2' : 'min-w-16 px-3 py-1.5')}>
                            <span className={cn('font-semibold uppercase tracking-wider', large ? 'text-base' : 'text-[11px]')}>{one}</span>
                            <span className={cn('tabular-nums leading-none', large ? 'text-6xl' : 'text-2xl')}>{m.table ?? '–'}</span>
                        </span>
                        <span className={cn('min-w-0 flex-1 font-semibold text-slate-900 dark:text-white', large ? (crowded ? 'text-2xl' : 'text-3xl') : 'text-base')}>
                            <span className="block truncate">{nameOf(byId, m.teamA)}</span>
                            <span className="block truncate"><span className="mr-2 font-normal text-slate-500 dark:text-slate-400">×</span>{nameOf(byId, m.teamB)}</span>
                        </span>
                        {m.startedAt !== undefined && <MatchClock startedAt={m.startedAt} limitMinutes={tournament.timeLimitMinutes} large={large && !crowded} />}
                    </li>
                ))}
            </ul>
            {next.length > 0 && (
                <div className={cn('text-slate-700 dark:text-slate-300', large ? 'text-2xl' : 'text-sm')}>
                    <span className="font-semibold text-slate-900 dark:text-white">A seguir, estejam prontos:</span>
                    <ul className={cn('mt-1', large && 'mt-3 grid grid-cols-2 gap-x-10 gap-y-2')}>
                        {next.map(m => <li key={m._id} className="truncate">{nameOf(byId, m.teamA)} × {nameOf(byId, m.teamB)}</li>)}
                    </ul>
                </div>
            )}
        </div>
    );
};

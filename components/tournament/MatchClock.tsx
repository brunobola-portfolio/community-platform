import React from 'react';
import { AlarmClock, Clock } from 'lucide-react';
import { clockOf } from '../../convex/lib/tournament/courts';
import { cn } from '../../utils/cn';
import { useNow } from '../../hooks/useNow';

interface MatchClockProps {
    startedAt: number;
    /** With a limit it counts down and turns red when time is up; without one it counts up. */
    limitMinutes?: number;
    large?: boolean;
}

function mmss(ms: number): string {
    const total = Math.floor(ms / 1000);
    const [h, m, s] = [Math.floor(total / 3600), Math.floor((total % 3600) / 60), total % 60];
    const two = (n: number) => String(n).padStart(2, '0');
    return h ? `${h}:${two(m)}:${two(s)}` : `${two(m)}:${two(s)}`;
}

/** The clock of a match on court. */
export const MatchClock: React.FC<MatchClockProps> = ({ startedAt, limitMinutes, large = false }) => {
    const { ms, over, limited } = clockOf(startedAt, useNow(), limitMinutes);
    const last = limited && !over && ms <= 5 * 60_000;
    const Icon = over ? AlarmClock : Clock;
    return (
        <span
            role="timer"
            title={!limited ? 'Tempo de jogo' : over ? 'Passou o limite de tempo' : 'Tempo que falta'}
            className={cn(
                'inline-flex shrink-0 items-center gap-1.5 rounded-full font-mono font-bold tabular-nums',
                large ? 'px-3 py-1 text-lg lg:px-4 lg:text-2xl' : 'px-2.5 py-0.5 text-xs',
                over ? 'bg-red-500/15 text-red-700 dark:text-red-300' : last ? 'bg-amber-500/15 text-amber-800 dark:text-amber-300' : 'bg-slate-500/15 text-slate-700 dark:text-slate-200',
            )}
        >
            <Icon size={large ? 22 : 13} aria-hidden="true" />
            {over ? `Tempo! +${mmss(ms)}` : mmss(ms)}
        </span>
    );
};

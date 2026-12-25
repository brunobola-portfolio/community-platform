import React, { useEffect, useState } from 'react';
import { cn } from '../../utils/cn';

interface NumberReelProps {
    /** The number the server drew; the reel only decides how long people wait for it. */
    result: number;
    firstNumber: number;
    ticketCount: number;
    rolling: boolean;
    className?: string;
}

const FIRST_DELAY = 50;
/** Each tick waits a little longer than the last, so the reel visibly slows down. */
const SLOWDOWN = 1.09;

/** Any number of the raffle, for show: it is replaced by the real result and never chosen from. */
const passing = (first: number, count: number) => first + Math.floor(Math.random() * count);

/* leading-none comes last: cn drops a line height that is followed by a font size */
export const NumberReel: React.FC<NumberReelProps> = ({ result, firstNumber, ticketCount, rolling, className }) => {
    const [shown, setShown] = useState(() => passing(firstNumber, ticketCount));

    useEffect(() => {
        if (!rolling) return;
        let delay = FIRST_DELAY;
        let timer = 0;
        const tick = () => {
            setShown(passing(firstNumber, ticketCount));
            delay *= SLOWDOWN;
            timer = window.setTimeout(tick, delay);
        };
        timer = window.setTimeout(tick, delay);
        return () => window.clearTimeout(timer);
    }, [rolling, firstNumber, ticketCount]);

    return (
        <span aria-hidden="true" className={cn('block font-bold tabular-nums transition-colors duration-500', rolling ? 'text-white/45' : 'text-white animate-fade-in-up', className, 'leading-none')}>
            {rolling ? shown : result}
        </span>
    );
};

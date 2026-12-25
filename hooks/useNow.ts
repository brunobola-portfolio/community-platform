import { useEffect, useState } from 'react';

/** The current time, refreshed while the component is on screen; `active: false` stops the timer. */
export function useNow(everyMs = 1000, active = true): number {
    const [now, setNow] = useState(() => Date.now());
    useEffect(() => {
        if (!active) return;
        setNow(Date.now());
        const timer = window.setInterval(() => setNow(Date.now()), everyMs);
        return () => window.clearInterval(timer);
    }, [everyMs, active]);
    return now;
}

import { useEffect, useRef, useState } from 'react';

/** Finger jitter and the bounce at the end of a page are not a change of direction. */
const MIN_MOVE = 8;

/** True while the page is being scrolled down; false again as soon as it goes up, or at the top. */
export function useScrollingDown(): boolean {
    const [down, setDown] = useState(false);
    const last = useRef(0);

    useEffect(() => {
        const onScroll = () => {
            const y = window.scrollY;
            if (y < 20) setDown(false);
            else if (Math.abs(y - last.current) < MIN_MOVE) return;
            else setDown(y > last.current);
            last.current = y;
        };
        window.addEventListener('scroll', onScroll, { passive: true });
        return () => window.removeEventListener('scroll', onScroll);
    }, []);

    return down;
}

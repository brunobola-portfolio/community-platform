import { useEffect, useRef } from 'react';

/**
 * Keeps the selected chip of a horizontal strip in view (the round being
 * played is often the 7th of 9, off the edge of a phone screen). Scrolls only
 * the strip, never the page.
 */
export function useActiveChip<T extends HTMLElement>(activeKey: string | undefined) {
    const ref = useRef<T>(null);
    useEffect(() => {
        const strip = ref.current;
        const chip = strip?.querySelector<HTMLElement>('[aria-current="true"]');
        if (!strip || !chip) return;
        strip.scrollTo({ left: chip.offsetLeft - strip.clientWidth / 2 + chip.clientWidth / 2, behavior: 'smooth' });
    }, [activeKey]);
    return ref;
}

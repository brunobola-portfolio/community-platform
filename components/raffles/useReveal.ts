import { useEffect, useState } from 'react';
import { pendingReveals, revealKey, type PublicPrize } from '../../utils/raffleView';

const ROLL_MS = 3800;
/** Time to read the number and clap before the next prize starts. */
const HOLD_MS = 5000;

const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export interface Reveal {
    /** The prize on stage: being rolled, or the last one announced. */
    current?: PublicPrize;
    rolling: boolean;
    /** Results the room must not see yet: the list keeps them blank. */
    hidden: ReadonlySet<string>;
}

/**
 * Announces results one at a time as they arrive from the server. What was
 * already drawn when the screen opened is simply shown: reloading the page in
 * the middle of the evening never replays it.
 */
export function useReveal(prizes: readonly PublicPrize[]): Reveal {
    const [shown, setShown] = useState<ReadonlySet<string>>(() => new Set(prizes.filter((p) => p.winningNumber !== undefined).map(revealKey)));
    const [landed, setLanded] = useState<string | null>(null);
    const pending = pendingReveals(prizes, shown);
    const next = pending[0];
    const nextKey = next ? revealKey(next) : null;

    useEffect(() => {
        if (!nextKey) return;
        const roll = prefersReducedMotion() ? 0 : ROLL_MS;
        const land = window.setTimeout(() => setLanded(nextKey), roll);
        const done = window.setTimeout(() => setShown((s) => new Set([...s, nextKey])), roll + HOLD_MS);
        return () => { window.clearTimeout(land); window.clearTimeout(done); };
    }, [nextKey]);

    const rolling = nextKey !== null && landed !== nextKey;
    const hidden = new Set(pending.filter((p) => revealKey(p) !== landed).map((p) => p.id));
    const last = [...prizes].filter((p) => p.winningNumber !== undefined && !hidden.has(p.id)).sort((a, b) => (b.drawnAt ?? 0) - (a.drawnAt ?? 0))[0];
    return { current: next ?? last, rolling, hidden };
}

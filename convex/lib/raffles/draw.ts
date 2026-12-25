/**
 * The draw itself. Every number in the pool has exactly the same chance: the
 * random source is cryptographic and values that would favour the first
 * numbers are thrown away. Pure, with the source injected, so tests can pin it.
 */

export type RandomUint32 = () => number;

const UINT32 = 0x100000000;

export function secureUint32(): number {
    const buffer = new Uint32Array(1);
    crypto.getRandomValues(buffer);
    return buffer[0];
}

/** A whole number from 0 to size - 1, uniform: a plain `%` would favour the low ones. */
export function uniformIndex(size: number, random: RandomUint32 = secureUint32): number {
    if (!Number.isInteger(size) || size < 1 || size > UINT32) throw new RangeError('size must be between 1 and 2^32');
    const limit = Math.floor(UINT32 / size) * size;
    for (;;) {
        const value = random();
        if (value < limit) return value % size;
    }
}

/** `count` different items, each combination equally likely. */
export function pickDistinct<T>(pool: readonly T[], count: number, random: RandomUint32 = secureUint32): T[] {
    const items = [...pool];
    const wanted = Math.min(count, items.length);
    for (let i = 0; i < wanted; i++) {
        const j = i + uniformIndex(items.length - i, random);
        [items[i], items[j]] = [items[j], items[i]];
    }
    return items.slice(0, wanted);
}

export interface DrawRequest {
    /** Numbers that may win: sold, and paid unless the board said otherwise. */
    pool: readonly number[];
    prizes: number;
    /** Numbers that already won another prize of this raffle. */
    alreadyWon: readonly number[];
    /** Set aside by a redraw of this same prize: they never come back to it. */
    excluded?: readonly number[];
    /** Lets one number win several prizes. */
    allowRepeat: boolean;
}

export interface Winner {
    number: number;
    /** How many numbers were in for this prize. */
    poolSize: number;
}

export type DrawOutcome = { winners: Winner[]; error?: undefined } | { winners?: undefined; error: string };

export function drawWinners(request: DrawRequest, random: RandomUint32 = secureUint32): DrawOutcome {
    const out = new Set([...(request.excluded ?? []), ...(request.allowRepeat ? [] : request.alreadyWon)]);
    let eligible = [...new Set(request.pool)].filter((n) => !out.has(n));
    if (!eligible.length) return { error: 'Não há números para sortear. Confirme as vendas e os pagamentos.' };
    if (!request.allowRepeat && eligible.length < request.prizes) {
        return { error: `Há ${request.prizes} prémios por sortear e só ${eligible.length} ${eligible.length === 1 ? 'número' : 'números'} a sorteio. Deixe que um número ganhe mais do que um prémio, ou venda mais números.` };
    }
    const winners: Winner[] = [];
    for (let i = 0; i < request.prizes; i++) {
        const number = eligible[uniformIndex(eligible.length, random)];
        winners.push({ number, poolSize: eligible.length });
        if (!request.allowRepeat) eligible = eligible.filter((n) => n !== number);
    }
    return { winners };
}

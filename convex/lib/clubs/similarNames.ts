/**
 * Names in a ranking that may be the same person written in two ways ("Rui
 * Silva" and "Rui M. Silva"). Only ever a hint for the board: nothing is
 * merged, because two people may well share a name.
 */

import { playerKey } from '../tournament/teamNames';

export interface SimilarPair {
    a: string;
    b: string;
}

/** Enough to act on; a longer list would not be read. */
export const MAX_SIMILAR_PAIRS = 20;
const MIN_LENGTH_FOR_TYPO = 6;

/** Letters to change, add or drop to turn one text into the other. */
function editDistance(a: string, b: string): number {
    let previous = Array.from({ length: b.length + 1 }, (_, j) => j);
    for (let i = 1; i <= a.length; i++) {
        const row = [i];
        for (let j = 1; j <= b.length; j++) {
            row[j] = Math.min(previous[j] + 1, row[j - 1] + 1, previous[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        }
        previous = row;
    }
    return previous[b.length];
}

const words = (name: string) => playerKey(name).split(/[\s.]+/).filter(Boolean);

/** "j" stands for "joao"; two full words have to match. */
const sameWord = (x: string, y: string) => x === y || (x.length === 1 && y.startsWith(x)) || (y.length === 1 && x.startsWith(y));

/** The shorter name fits inside the longer one, in order and from the first word. */
function isShortForm(a: string[], b: string[]): boolean {
    const [short, long] = a.length <= b.length ? [a, b] : [b, a];
    if (!short.length || !sameWord(short[0], long[0])) return false;
    let from = 1;
    for (const word of short.slice(1)) {
        const at = long.findIndex((candidate, i) => i >= from && sameWord(word, candidate));
        if (at === -1) return false;
        from = at + 1;
    }
    return true;
}

export function looksLikeSamePerson(a: string, b: string): boolean {
    const [x, y] = [playerKey(a), playerKey(b)];
    if (!x || !y || x === y) return false;
    if (isShortForm(words(a), words(b))) return true;
    return Math.min(x.length, y.length) >= MIN_LENGTH_FOR_TYPO && Math.abs(x.length - y.length) <= 1 && editDistance(x, y) === 1;
}

/**
 * Pairs worth a look. Two names on the lists of the same tournament are two
 * people, so those pairs are left out.
 */
export function similarNames(names: string[], tournaments: { teams: { players: string[] }[] }[]): SimilarPair[] {
    const rosters = tournaments.map((t) => new Set(t.teams.flatMap((team) => team.players.map(playerKey))));
    const pairs: SimilarPair[] = [];
    for (let i = 0; i < names.length; i++) {
        for (let j = i + 1; j < names.length; j++) {
            if (!looksLikeSamePerson(names[i], names[j])) continue;
            const [x, y] = [playerKey(names[i]), playerKey(names[j])];
            if (rosters.some((r) => r.has(x) && r.has(y))) continue;
            pairs.push({ a: names[i], b: names[j] });
            if (pairs.length >= MAX_SIMILAR_PAIRS) return pairs;
        }
    }
    return pairs;
}

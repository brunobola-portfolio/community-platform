/**
 * Who plays whom: round-robin rounds, groups and team codes. Pure and
 * deterministic for a given order, so a draw can be shown before it is saved
 * and tests pin the exact fixtures.
 */

export interface Pairing {
    a: string;
    b: string;
}

export interface Round {
    pairs: Pairing[];
    /** The team that sits this round out when the count is odd. */
    rest?: string;
}

/**
 * Circle method: the first team stays put and the rest rotate, so every pair
 * meets exactly once in n-1 rounds (n rounds with a rest when n is odd). The
 * fixed team swaps sides every round so nobody is always "home"; a second leg
 * repeats the rounds with sides reversed.
 */
export function roundRobin(ids: string[], legs: 1 | 2 = 1): Round[] {
    if (ids.length < 2) return [];
    const slots: (string | null)[] = [...ids];
    if (slots.length % 2 === 1) slots.push(null);
    const n = slots.length;
    const rounds: Round[] = [];
    for (let r = 0; r < n - 1; r++) {
        const pairs: Pairing[] = [];
        let rest: string | undefined;
        for (let i = 0; i < n / 2; i++) {
            const left = slots[i];
            const right = slots[n - 1 - i];
            if (left === null || right === null) {
                rest = (left ?? right) ?? undefined;
                continue;
            }
            const flip = i === 0 ? r % 2 === 1 : false;
            pairs.push(flip ? { a: right, b: left } : { a: left, b: right });
        }
        rounds.push({ pairs, rest });
        // Keep slot 0, move the last slot to position 1
        slots.splice(1, 0, slots.pop() as string | null);
    }
    if (legs === 2) {
        const back = rounds.map((round) => ({ pairs: round.pairs.map((p) => ({ a: p.b, b: p.a })), rest: round.rest }));
        return [...rounds, ...back];
    }
    return rounds;
}

/** Fisher–Yates with an injectable source, so the draw is fair and tests are repeatable. */
export function shuffle<T>(items: readonly T[], random: () => number = Math.random): T[] {
    const out = [...items];
    for (let i = out.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
}

/** A, B, … Z, AA, AB: the short code printed on the round sheets. */
export function teamCode(index: number): string {
    let n = index;
    let code = '';
    do {
        code = String.fromCharCode(65 + (n % 26)) + code;
        n = Math.floor(n / 26) - 1;
    } while (n >= 0);
    return code;
}

/** The first code (in A, B, … order) no team is using yet. */
export function nextFreeCode(used: Iterable<string>): string {
    const taken = new Set(used);
    for (let i = 0; i < 1000; i++) {
        const code = teamCode(i);
        if (!taken.has(code)) return code;
    }
    return teamCode(taken.size);
}

/**
 * Deals teams into groups in a snake (A B C C B A …), so with a seeded order
 * the strongest are spread out, and group sizes never differ by more than one.
 */
export function splitIntoGroups<T extends string>(ids: T[], groupCount: number): T[][] {
    const count = Math.max(1, Math.min(groupCount, Math.floor(ids.length / 2) || 1));
    const groups: T[][] = Array.from({ length: count }, () => []);
    ids.forEach((id, i) => {
        const lap = Math.floor(i / count);
        const pos = i % count;
        groups[lap % 2 === 0 ? pos : count - 1 - pos].push(id);
    });
    return groups;
}

/** Why a groups setup cannot be drawn with this many teams; null when it can. */
export function groupsError(teamCount: number, groupCount: number, qualifiers: number): string | null {
    if (groupCount < 1 || groupCount > 16) return 'Escolha entre 1 e 16 grupos.';
    if (teamCount < groupCount * 2) return `Com ${groupCount} grupos são precisas pelo menos ${groupCount * 2} equipas.`;
    const smallest = Math.floor(teamCount / groupCount);
    if (qualifiers < 1 || qualifiers > smallest) return `Passam entre 1 e ${smallest} equipas por grupo.`;
    if (groupCount * qualifiers < 2) return 'A fase final precisa de pelo menos 2 equipas apuradas.';
    return null;
}

/** Most matches one draw creates; keeps a draw well inside a single database transaction. */
export const MAX_MATCHES = 2000;

/** Matches a round-robin draw will create: per group n(n-1)/2, times the legs. */
export function roundRobinMatchCount(teamCount: number, groupCount: number, legs: number): number {
    const groups = Math.max(1, Math.min(groupCount, teamCount));
    let total = 0;
    for (let g = 0; g < groups; g++) {
        const size = Math.floor(teamCount / groups) + (g < teamCount % groups ? 1 : 0);
        total += (size * (size - 1)) / 2;
    }
    return total * legs;
}

/** Group letter for an index: 0 → "A". */
export function groupName(index: number): string {
    return teamCode(index);
}

/**
 * Numbers the tables (or courts) of a round 1, 2, 3… and starts over when the
 * venue has fewer tables than matches: those wait for a free table.
 */
export function assignTables(matchCount: number, tables: number | undefined): (number | undefined)[] {
    if (!tables || tables < 1) return Array.from({ length: matchCount }, (_, i) => i + 1);
    return Array.from({ length: matchCount }, (_, i) => (i % tables) + 1);
}

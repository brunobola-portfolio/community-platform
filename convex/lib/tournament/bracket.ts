/**
 * Knockout brackets: seeding, byes, where a winner goes next and what each
 * round is called. Positions are (round, slot); the winner of slot s in round
 * r plays slot floor(s / 2) of round r + 1, on side A when s is even.
 */

export interface BracketMatch {
    round: number;
    slot: number;
    teamA?: string;
    teamB?: string;
    /** First-round match with only one team: it goes through without playing. */
    bye: boolean;
    thirdPlace?: boolean;
}

export function bracketSize(teamCount: number): number {
    let size = 2;
    while (size < teamCount) size *= 2;
    return size;
}

export function roundCount(size: number): number {
    return Math.round(Math.log2(size));
}

/** Rounds of a saved bracket, read from how many first-round matches it has. */
export function knockoutRoundTotal(knockout: { round: number; thirdPlace?: boolean }[]): number {
    const firstRound = knockout.filter((m) => m.round === 1 && !m.thirdPlace).length;
    return firstRound ? roundCount(bracketSize(firstRound * 2)) : 0;
}

/**
 * Standard seed order: seed 1 and 2 can only meet in the final, 1–4 in the
 * semi-finals, and byes fall to the top seeds. For 8: 1 8 4 5 2 7 3 6.
 */
export function seedOrder(size: number): number[] {
    let order = [1, 2];
    while (order.length < size) {
        const next = order.length * 2 + 1;
        order = order.flatMap((seed) => [seed, next - seed]);
    }
    return order;
}

/** Where the winner of (round, slot) plays next, or null after the final. */
export function nextPosition(round: number, slot: number, rounds: number): { round: number; slot: number; side: 'A' | 'B' } | null {
    if (round >= rounds) return null;
    return { round: round + 1, slot: Math.floor(slot / 2), side: slot % 2 === 0 ? 'A' : 'B' };
}

/**
 * Every match of the bracket for teams listed best seed first. First-round
 * byes are marked and their team is already placed in round two, so the board
 * never has to "play" a bye.
 */
export function buildBracket(seeded: string[], thirdPlace: boolean): BracketMatch[] {
    if (seeded.length < 2) return [];
    const size = bracketSize(seeded.length);
    const rounds = roundCount(size);
    const order = seedOrder(size);
    const matches: BracketMatch[] = [];
    for (let r = 1; r <= rounds; r++) {
        const slots = size / 2 ** r;
        for (let s = 0; s < slots; s++) matches.push({ round: r, slot: s, bye: false });
    }
    const at = (round: number, slot: number) => matches.find((m) => m.round === round && m.slot === slot && !m.thirdPlace) as BracketMatch;
    for (let s = 0; s < size / 2; s++) {
        const match = at(1, s);
        match.teamA = seeded[order[s * 2] - 1];
        match.teamB = seeded[order[s * 2 + 1] - 1];
        if (!match.teamA || !match.teamB) {
            match.bye = true;
            const through = match.teamA ?? match.teamB;
            const next = nextPosition(1, s, rounds);
            if (next && through) {
                const target = at(next.round, next.slot);
                if (next.side === 'A') target.teamA = through; else target.teamB = through;
            }
        }
    }
    if (thirdPlace && hasThirdPlace(seeded.length)) matches.push({ round: rounds, slot: 1, bye: false, thirdPlace: true });
    return matches;
}

/**
 * A 3rd place match needs two semi-final losers: with 3 teams one semi-final
 * is a bye and the match could never be played.
 */
export function hasThirdPlace(teamCount: number): boolean {
    return teamCount >= 4;
}

/** "Final", "Meias-finais", "Quartos de final", "Oitavos de final", "1.ª eliminatória". */
export function roundName(round: number, rounds: number, thirdPlace = false): string {
    if (thirdPlace) return '3.º e 4.º lugar';
    const fromEnd = rounds - round;
    if (fromEnd === 0) return 'Final';
    if (fromEnd === 1) return 'Meias-finais';
    if (fromEnd === 2) return 'Quartos de final';
    if (fromEnd === 3) return 'Oitavos de final';
    return `${round}.ª eliminatória`;
}

/**
 * Seeds the knockout from group tables: every winner first (group order),
 * then the runners-up and so on. Paired by seedOrder, that puts 1.º A against
 * the last runner-up; any first-round pair from the same group is then
 * swapped with a neighbour so groups do not replay in the first knockout game.
 */
export function seedFromGroups(groupTables: string[][], qualifiers: number): string[] {
    const seeded: string[] = [];
    for (let place = 0; place < qualifiers; place++) {
        for (const table of groupTables) if (table[place]) seeded.push(table[place]);
    }
    const groupOf = new Map<string, number>();
    groupTables.forEach((table, g) => table.forEach((id) => groupOf.set(id, g)));
    return avoidSameGroup(seeded, groupOf);
}

function avoidSameGroup(seeded: string[], groupOf: Map<string, number>): string[] {
    const size = bracketSize(seeded.length);
    const order = seedOrder(size);
    const out = [...seeded];
    const pairOf = (s: number) => [order[s * 2] - 1, order[s * 2 + 1] - 1];
    const clash = (s: number) => {
        const [x, y] = pairOf(s);
        return out[x] !== undefined && out[y] !== undefined && groupOf.get(out[x]) === groupOf.get(out[y]);
    };
    /** Trades one of the two teams of a pair for the one in the same position of another. */
    const trade = (s: number, position: 0 | 1) => {
        const here = pairOf(s)[position];
        for (let t = 0; t < size / 2; t++) {
            const there = pairOf(t)[position];
            if (t === s || out[there] === undefined) continue;
            [out[here], out[there]] = [out[there], out[here]];
            if (!clash(s) && !clash(t)) return;
            [out[here], out[there]] = [out[there], out[here]];
        }
    };
    for (let s = 0; s < size / 2; s++) {
        if (clash(s)) trade(s, 1);
        // The only real match of a round full of exempt teams: then a neighbour gives up its bye
        if (clash(s)) trade(s, 0);
    }
    return out;
}

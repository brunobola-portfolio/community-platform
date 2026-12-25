import { describe, expect, it } from 'vitest';
import { conflictMessage, formatNumbers, nextFree, parseNumbers } from '../convex/lib/raffles/numbers';
import { drawWinners, pickDistinct, uniformIndex } from '../convex/lib/raffles/draw';
import { amendTickets, removalProblem, withoutPhones, wonNumbers } from '../convex/lib/raffles/amend';
import { fieldsProblem, mergePrizes, resultsKept, salesProblem, statusProblem, tariffProblem, type Prize } from '../convex/lib/raffles/rules';
import { amount, groupByBuyer, matchesSearch, raffleTotals, NO_SELLER } from '../convex/lib/raffles/totals';

const RANGE = { firstNumber: 1, ticketCount: 200 };
const sequence = (...values: number[]) => () => {
    const next = values.shift();
    if (next === undefined) throw new Error('asked for more randomness than expected');
    return next;
};

/** Small deterministic generator, only to count outcomes in tests. */
const lcg = (seed: number) => () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    // The low bits of an LCG have a short period; mix them before use
    let x = seed;
    x = Math.imul(x ^ (x >>> 16), 0x45d9f3b) >>> 0;
    return (x ^ (x >>> 16)) >>> 0;
};

describe('parseNumbers', () => {
    it('reads numbers and ranges the way people write them', () => {
        expect(parseNumbers('1-5', RANGE).numbers).toEqual([1, 2, 3, 4, 5]);
        expect(parseNumbers(' 7, 3;12 3 ', RANGE).numbers).toEqual([3, 7, 12]);
        expect(parseNumbers('10 a 12 e 20', RANGE).numbers).toEqual([10, 11, 12, 20]);
        expect(parseNumbers('8 – 10', RANGE).numbers).toEqual([8, 9, 10]);
        expect(parseNumbers('5 até 3', RANGE).numbers).toEqual([3, 4, 5]);
    });

    it('refuses what it cannot place, saying why', () => {
        expect(parseNumbers('', RANGE).error).toContain('1-50');
        expect(parseNumbers('abc', RANGE).error).toContain('abc');
        expect(parseNumbers('0', RANGE).error).toContain('do 1 ao 200');
        expect(parseNumbers('190-201', RANGE).error).toContain('do 1 ao 200');
        expect(parseNumbers('1-999999', RANGE).error).toContain('do 1 ao 200');
        expect(parseNumbers('1-5000', { firstNumber: 1, ticketCount: 5000 }).error).toContain('500');
        expect(parseNumbers('-5', RANGE).error).toBeDefined();
    });
});

describe('formatNumbers', () => {
    it('joins runs of three or more', () => {
        expect(formatNumbers([3, 1, 2, 7, 9, 10])).toBe('1-3, 7, 9 e 10');
        expect(formatNumbers([4])).toBe('4');
        expect(formatNumbers([])).toBe('');
    });
    it('shortens a long list', () => {
        expect(formatNumbers([1, 3, 5, 7], 2)).toBe('1, 3 e mais 2');
    });
    it('round-trips with the parser', () => {
        const numbers = [1, 2, 3, 9, 20, 21, 22, 23, 60, 61];
        expect(parseNumbers(formatNumbers(numbers), RANGE).numbers).toEqual(numbers);
    });
});

describe('selling', () => {
    it('finds the next free numbers and stops at the end', () => {
        expect(nextFree(RANGE, new Set([1, 2, 4]), 3)).toEqual([3, 5, 6]);
        expect(nextFree({ firstNumber: 1, ticketCount: 3 }, new Set([2]), 5)).toEqual([1, 3]);
    });

    it('names the numbers somebody else sold first', () => {
        expect(conflictMessage([1, 2], [3])).toBeNull();
        expect(conflictMessage([12], [12])).toBe('O número 12 acabou de ser vendido. Escolha outro.');
        expect(conflictMessage([1, 2, 3], [2])).toContain('O número 2 já foi vendido. Não se gravou nada: tire-o');
        expect(conflictMessage([1, 2, 3, 4], [2, 3, 4])).toContain('Os números 2-4 já foram vendidos. Não se gravou nada: tire-os');
    });

    it('only sells while open and before the first prize', () => {
        const prizes: Prize[] = [{ id: 'p1', name: 'Presunto' }];
        expect(salesProblem({ status: 'open', prizes })).toBeNull();
        expect(salesProblem({ status: 'draft', prizes })).toContain('Abrir vendas');
        expect(salesProblem({ status: 'cancelled', prizes })).toContain('anulado');
        expect(salesProblem({ status: 'open', prizes: [{ ...prizes[0], winningNumber: 0 }] })).toContain('fecharam');
    });
});

describe('the draw', () => {
    it('throws away values that would favour the first numbers', () => {
        // 2^32 = 3 × 1431655765 + 1: the very last value belongs to nobody
        expect(uniformIndex(3, sequence(0xffffffff, 4))).toBe(1);
        expect(uniformIndex(1, sequence(123))).toBe(0);
        expect(() => uniformIndex(0, sequence(1))).toThrow(RangeError);
    });

    it('gives every number the same chance', () => {
        const random = lcg(42);
        const counts = new Array<number>(10).fill(0);
        for (let i = 0; i < 20000; i++) counts[uniformIndex(10, random)]++;
        const chi2 = counts.reduce((sum, c) => sum + (c - 2000) ** 2 / 2000, 0);
        // 9 degrees of freedom: 27.9 is the 99.9% limit
        expect(chi2).toBeLessThan(27.9);
    });

    it('never picks the same item twice', () => {
        const pool = Array.from({ length: 50 }, (_, i) => i + 1);
        const random = lcg(7);
        for (let i = 0; i < 100; i++) expect(new Set(pickDistinct(pool, 20, random)).size).toBe(20);
        expect(pickDistinct(pool, 80, random).sort((a, b) => a - b)).toEqual(pool);
        expect(pool[0]).toBe(1);
    });

    it('gives each number one prize at most, by default', () => {
        const random = lcg(3);
        for (let i = 0; i < 100; i++) {
            const { winners } = drawWinners({ pool: [1, 2, 3, 4, 5], prizes: 3, alreadyWon: [2], allowRepeat: false }, random);
            expect(new Set(winners?.map((w) => w.number)).size).toBe(3);
            expect(winners?.some((w) => w.number === 2)).toBe(false);
            expect(winners?.map((w) => w.poolSize)).toEqual([4, 3, 2]);
        }
    });

    it('lets one number win everything only when asked', () => {
        const { winners } = drawWinners({ pool: [9], prizes: 2, alreadyWon: [9], allowRepeat: true }, lcg(1));
        expect(winners).toEqual([{ number: 9, poolSize: 1 }, { number: 9, poolSize: 1 }]);
        expect(drawWinners({ pool: [9], prizes: 1, alreadyWon: [9], allowRepeat: false }, lcg(1)).error).toBeDefined();
    });

    it('never gives a prize back to the number set aside', () => {
        const random = lcg(11);
        for (let i = 0; i < 50; i++) {
            const { winners } = drawWinners({ pool: [1, 2], prizes: 1, alreadyWon: [], excluded: [1], allowRepeat: true }, random);
            expect(winners).toEqual([{ number: 2, poolSize: 1 }]);
        }
    });

    it('refuses more prizes than numbers and an empty pool', () => {
        expect(drawWinners({ pool: [1, 2], prizes: 3, alreadyWon: [], allowRepeat: false }, lcg(1)).error).toContain('3 prémios');
        expect(drawWinners({ pool: [], prizes: 1, alreadyWon: [], allowRepeat: true }, lcg(1)).error).toContain('Não há números');
    });
});

describe('changing a raffle', () => {
    const base = { ...RANGE, ticketPrice: 1, status: 'open' as const, prizes: [{ id: 'p1', name: 'Presunto' }] };

    it('checks the basic limits', () => {
        expect(fieldsProblem({ ...RANGE, ticketPrice: 0 })).toBeNull();
        expect(fieldsProblem({ ...RANGE, ticketCount: 5001, ticketPrice: 1 })).toContain('5000');
        expect(fieldsProblem({ ...RANGE, ticketPrice: -1 })).toContain('preço');
        expect(fieldsProblem({ ...RANGE, firstNumber: 1.5, ticketPrice: 1 })).toContain('primeiro número');
    });

    it('never leaves a sold number outside the raffle', () => {
        const sold = { lowest: 5, highest: 150, paidCount: 0 };
        expect(tariffProblem(base, { ...base, ticketCount: 150 }, sold)).toBeNull();
        expect(tariffProblem(base, { ...base, ticketCount: 149 }, sold)).toContain('150');
        expect(tariffProblem(base, { ...base, firstNumber: 6 }, sold)).toContain('5');
        expect(tariffProblem(base, { ...base, ticketCount: 10 }, { paidCount: 0 })).toBeNull();
    });

    it('keeps the price once somebody paid it', () => {
        expect(tariffProblem(base, { ...base, ticketPrice: 2 }, { lowest: 1, highest: 1, paidCount: 0 })).toBeNull();
        expect(tariffProblem(base, { ...base, ticketPrice: 2 }, { lowest: 1, highest: 1, paidCount: 1 })).toContain('pagos');
    });

    it('freezes numbers and price after the first draw', () => {
        const drawn = { ...base, prizes: [{ id: 'p1', name: 'Presunto', winningNumber: 3 }] };
        expect(tariffProblem(drawn, { ...base, ticketCount: 300 }, { paidCount: 0 })).toContain('já começou');
        expect(tariffProblem(drawn, base, { paidCount: 3 })).toBeNull();
    });

    it('keeps announced results through an edit of the prizes', () => {
        const current: Prize[] = [{ id: 'p1', name: 'Presunto', winningNumber: 7, drawnAt: 1 }, { id: 'p2', name: 'Vinho' }];
        expect(mergePrizes(current, [{ id: 'p1', name: 'Presunto' }, { id: 'p2', name: 'Vinho tinto' }, { name: ' Bolo ' }, { name: '' }]).prizes)
            .toEqual([current[0], { id: 'p2', name: 'Vinho tinto' }, { id: 'p3', name: 'Bolo' }]);
        expect(mergePrizes(current, [{ id: 'p2', name: 'Vinho' }]).error).toContain('Presunto');
        expect(mergePrizes(current, [{ id: 'p2', name: 'Vinho' }, { id: 'p1', name: 'Presunto' }]).error).toContain('Presunto');
        expect(mergePrizes(current, [{ id: 'p1', name: 'Outro' }, { id: 'p2', name: 'Vinho' }]).error).toContain('Presunto');
        expect(mergePrizes([current[0]], [{ id: 'p1', name: 'Presunto' }, { name: 'Mais um' }]).error).toContain('sorteio novo');
        expect(mergePrizes([], [{ name: ' ' }]).error).toBeDefined();
    });

    it('refuses the same prize sent twice, which used to move a drawn result', () => {
        const current: Prize[] = [{ id: 'p1', name: 'Presunto' }, { id: 'p2', name: 'Vinho', winningNumber: 7, drawnAt: 1 }];
        const attack = [{ id: 'p2', name: 'Vinho' }, { id: 'p2', name: 'Vinho' }];
        expect(mergePrizes(current, attack).error).toContain('duas vezes');
        expect(mergePrizes([{ id: 'p1', name: 'A' }], [{ id: 'p1', name: 'A' }, { id: 'p1', name: 'B' }]).error).toContain('duas vezes');
    });

    it('checks that every drawn prize is where it was, with the same name and number', () => {
        const drawn: Prize = { id: 'p1', name: 'Presunto', winningNumber: 7, drawnAt: 1 };
        const open: Prize = { id: 'p2', name: 'Vinho' };
        expect(resultsKept([drawn, open], [drawn, { ...open, name: 'Bolo' }])).toBe(true);
        expect(resultsKept([drawn, open], [open, drawn])).toBe(false);
        expect(resultsKept([drawn, open], [open])).toBe(false);
        for (const change of [{ id: 'p9' }, { name: 'Outro' }, { winningNumber: 8 }, { winningNumber: undefined }]) {
            expect(resultsKept([drawn, open], [{ ...drawn, ...change }, open])).toBe(false);
        }
    });

    it('does not cancel or hide a raffle that already has winners', () => {
        const drawn = { status: 'open' as const, prizes: [{ id: 'p1', name: 'A', winningNumber: 1 }], soldCount: 3 };
        expect(statusProblem(drawn, 'cancelled')).toContain('até ao fim');
        expect(statusProblem({ ...base, soldCount: 3 }, 'draft')).toContain('vendidos');
        expect(statusProblem({ ...base, soldCount: 3 }, 'cancelled')).toBeNull();
        expect(statusProblem({ ...base, status: 'cancelled', soldCount: 3 }, 'open')).toBeNull();
    });
});

describe('changing a ticket after the draw', () => {
    const prizes: Prize[] = [
        { id: 'p1', name: 'Presunto', winningNumber: 7, redraws: [{ number: 3, reason: 'Prescindiu', at: 1 }] },
        { id: 'p2', name: 'Vinho' },
    ];
    const winner = { number: 7, buyerName: 'Ana', buyerPhone: '910000001', seller: 'João', paid: true };
    const other = { number: 8, buyerName: 'Rui', paid: true };
    const why = { reason: 'Nome trocado no talão', by: 'direcao@exemplo.pt', at: 50 };
    const buyer = { buyerName: 'Marta', buyerPhone: undefined, seller: undefined };

    it('counts the numbers that came out, also the ones set aside', () => {
        expect([...wonNumbers(prizes)].sort()).toEqual([3, 7]);
    });

    it('does not change the buyer of a winning number without a written reason', () => {
        for (const reason of [undefined, '', '  ab  ']) {
            const refused = amendTickets(prizes, [other, winner], buyer, { ...why, reason });
            expect(refused.error).toContain('número 7');
            expect(refused.changes).toBeUndefined();
        }
    });

    it('asks the same for a payment, in both directions', () => {
        expect(amendTickets(prizes, [winner], { paid: false }, { ...why, reason: undefined }).error).toContain('motivo');
        expect(amendTickets(prizes, [{ ...winner, paid: false }], { paid: true }, { ...why, reason: undefined }).error).toContain('motivo');
        expect(amendTickets(prizes, [{ ...other, number: 3 }], { paid: false }, { ...why, reason: undefined }).error).toContain('número 3');
    });

    it('keeps who had the winning number, and adds to what was already kept', () => {
        const first = amendTickets(prizes, [winner, other], buyer, why).changes!;
        const kept = { at: 50, by: 'direcao@exemplo.pt', reason: 'Nome trocado no talão', buyerName: 'Ana', buyerPhone: '910000001', seller: 'João', paid: true };
        expect(first[0]).toEqual({ ticket: winner, won: true, patch: { ...buyer, history: [kept] } });
        expect(first[1]).toEqual({ ticket: other, won: false, patch: buyer });
        const again = amendTickets(prizes, [{ number: 7, buyerName: 'Marta', paid: true, history: [kept] }], { paid: false }, { ...why, at: 60 }).changes!;
        expect(again[0].patch.history).toEqual([kept, { at: 60, by: why.by, reason: why.reason, buyerName: 'Marta', paid: true }]);
    });

    it('leaves alone what does not change, and other numbers need no reason', () => {
        expect(amendTickets(prizes, [winner], { paid: true }, { ...why, reason: undefined }).changes).toEqual([]);
        expect(amendTickets(prizes, [other], buyer, { ...why, reason: undefined }).changes).toHaveLength(1);
    });

    it('asks a reason to delete a raffle that has results', () => {
        expect(removalProblem(prizes, undefined)).toContain('motivo');
        expect(removalProblem(prizes, 'Era um teste')).toBeNull();
        expect(removalProblem([prizes[1]], undefined)).toBeNull();
    });

    it('never lets a phone number written in the reason reach the log', () => {
        expect(withoutPhones('Afinal é o 910 000 001 da Marta')).toBe('Afinal é o [telemóvel] da Marta');
        expect(withoutPhones('+351 910-000-001 e 910000002')).toBe('[telemóvel] e [telemóvel]');
        expect(withoutPhones('Trocou o 7 pelo 1250 em 24/12/2026')).toBe('Trocou o 7 pelo 1250 em 24/12/2026');
    });
});

describe('money and buyers', () => {
    const rows = [
        { number: 3, buyerName: 'Ana', buyerPhone: '910 000 001', seller: 'João', paid: true },
        { number: 1, buyerName: 'ana ', buyerPhone: '910000001', seller: 'joao', paid: false },
        { number: 2, buyerName: 'Rui', seller: undefined, paid: false },
        { number: 9, buyerName: 'Ana', buyerPhone: '910 000 002', seller: 'João', paid: false },
    ];

    it('adds up in cents, per seller, whoever owes most first', () => {
        expect(amount(3, 0.1)).toBe(0.3);
        const totals = raffleTotals(rows, 2.5);
        expect(totals).toMatchObject({ sold: 4, paid: 1, received: 2.5, pending: 7.5 });
        expect(totals.sellers).toEqual([
            { seller: 'João', sold: 3, paid: 1, received: 2.5, pending: 5 },
            { seller: NO_SELLER, sold: 1, paid: 0, received: 0, pending: 2.5 },
        ]);
        expect(raffleTotals([], 1)).toMatchObject({ sold: 0, received: 0, pending: 0, sellers: [] });
    });

    it('puts the numbers of one person on one line, never mixing two phones', () => {
        const groups = groupByBuyer(rows);
        expect(groups.map((g) => g.numbers)).toEqual([[1, 3], [9], [2]]);
    });

    it('finds by name, phone or exact number', () => {
        expect(rows.filter((r) => matchesSearch(r, 'joão')).length).toBe(3);
        expect(rows.filter((r) => matchesSearch(r, '000 002')).map((r) => r.number)).toEqual([9]);
        expect(rows.filter((r) => matchesSearch(r, '3')).map((r) => r.number)).toEqual([3]);
        expect(rows.filter((r) => matchesSearch(r, ' '))).toEqual([]);
    });
});

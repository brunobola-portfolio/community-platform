import { describe, expect, it } from 'vitest';
import { blockOf, blocks, checkNumber, entering, pendingReveals, percentSold, phaseLabel, raffleShareText, revealKey, type PublicPrize } from '../utils/raffleView';
import { raffleCsv } from '../utils/raffleCsv';
import { MAX_PRINT, recordSheetHtml, ticketsHtml, type RafflePrintContext } from '../utils/rafflePrint';

const prize = (id: string, extra: Partial<PublicPrize> = {}): PublicPrize => ({ id, name: `Prémio ${id}`, setAside: [], ...extra });

describe('numbers on screen', () => {
    it('never rounds up to sold out nor down to nothing', () => {
        expect(percentSold(0, 500)).toBe(0);
        expect(percentSold(1, 5000)).toBe(1);
        expect(percentSold(4999, 5000)).toBe(99);
        expect(percentSold(5000, 5000)).toBe(100);
    });

    it('cuts the grid in hundreds, whatever the first number', () => {
        expect(blocks({ firstNumber: 1, ticketCount: 250 })).toEqual([{ from: 1, to: 100 }, { from: 101, to: 200 }, { from: 201, to: 250 }]);
        expect(blocks({ firstNumber: 0, ticketCount: 100 })).toEqual([{ from: 0, to: 99 }]);
        expect(blockOf({ firstNumber: 501, ticketCount: 300 }, 601)).toBe(1);
    });

    it('says the draw is under way between the first and the last prize', () => {
        expect(phaseLabel('open', 0)).toBe('Vendas abertas');
        expect(phaseLabel('open', 1)).toBe('Sorteio a decorrer');
        expect(phaseLabel('drawn', 2)).toBe('Sorteado');
    });
});

describe('entering', () => {
    const base = { ticketPrice: 1, soldCount: 10, paidCount: 6, prizes: [{ id: 'a', name: 'A', winningNumber: 3 }, { id: 'b', name: 'B' }], winners: [{ prizeId: 'a', paid: true }] };
    it('counts like the server does', () => {
        expect(entering(base, { includeUnpaid: false, allowRepeat: false })).toBe(5);
        expect(entering(base, { includeUnpaid: true, allowRepeat: false })).toBe(9);
        expect(entering(base, { includeUnpaid: false, allowRepeat: true })).toBe(6);
        expect(entering({ ...base, ticketPrice: 0 }, { includeUnpaid: false, allowRepeat: false })).toBe(9);
        expect(entering({ ...base, winners: [{ prizeId: 'a', paid: false }] }, { includeUnpaid: false, allowRepeat: false })).toBe(6);
    });
});

describe('checkNumber', () => {
    const range = { firstNumber: 1, ticketCount: 100 };
    it('answers for a winner, a loser and everything in between', () => {
        const none = { ...range, prizes: [prize('1'), prize('2')] };
        const half = { ...range, prizes: [prize('1'), prize('2', { winningNumber: 7, setAside: [9] })] };
        const done = { ...range, prizes: [prize('1', { winningNumber: 5 }), prize('2', { winningNumber: 7 })] };
        expect(checkNumber(none, '')).toBeNull();
        expect(checkNumber(none, '101')?.tone).toBe('invalid');
        expect(checkNumber(none, 'sete')?.tone).toBe('invalid');
        expect(checkNumber(none, '7')?.text).toContain('ainda não começou');
        expect(checkNumber(half, ' 7 ')).toEqual({ tone: 'win', text: expect.stringContaining('Prémio 2') });
        expect(checkNumber(half, '9')?.text).toContain('de novo');
        expect(checkNumber(half, '8')?.text).toContain('Falta sortear 1 prémio');
        expect(checkNumber(done, '8')?.tone).toBe('lose');
    });
});

describe('pendingReveals', () => {
    it('announces results in order, the best prize last, and only once', () => {
        const prizes = [prize('1', { winningNumber: 4, drawnAt: 20 }), prize('2', { winningNumber: 5, drawnAt: 20 }), prize('3', { winningNumber: 6, drawnAt: 10 }), prize('4')];
        expect(pendingReveals(prizes, new Set()).map((p) => p.id)).toEqual(['3', '2', '1']);
        expect(pendingReveals(prizes, new Set(prizes.map(revealKey)))).toEqual([]);
    });

    it('shows a prize again after a second draw', () => {
        const before = prize('1', { winningNumber: 4, drawnAt: 20 });
        expect(pendingReveals([{ ...before, winningNumber: 8, drawnAt: 30 }], new Set([revealKey(before)]))).toHaveLength(1);
    });
});

describe('sharing and files', () => {
    it('invites before the draw and gives the numbers after it', () => {
        const raffle = { title: 'Cabaz de Natal', ticketPrice: 1, prizes: [{ name: 'Presunto' }] };
        expect(raffleShareText(raffle, 'Sábado')).toContain('Sorteio: Sábado');
        expect(raffleShareText({ ...raffle, prizes: [{ name: 'Presunto', winningNumber: 12 }] }, '')).toContain('Presunto: n.º 12');
    });

    it('defuses formulas typed as a name', () => {
        const csv = raffleCsv([{ number: 1, buyerName: '=HYPERLINK("x")', buyerPhone: '+351 910 000 000', paid: true, createdAt: 0 }], 1.5);
        expect(csv).toContain(`"'=HYPERLINK(""x"")"`);
        expect(csv).toContain(`'+351 910 000 000`);
        expect(csv).toContain('1,50');
        expect(csv.startsWith('\uFEFF')).toBe(true);
    });
});

describe('printed paper', () => {
    const ctx: RafflePrintContext = {
        brand: { siteName: 'ACR Vila Nova', color: 'red;}' }, title: 'Cabaz <de> Natal', when: 'Sábado às 21:00',
        prizes: ['Presunto', 'Vinho', 'Bolo', 'Queijo'], ticketPrice: 1, permitReference: '12/2026', url: 'https://www.exemplo.pt/sorteios/cabaz', from: 1, to: 15,
    };

    it('prints one ticket per number, one QR drawing and escapes the text', () => {
        const html = ticketsHtml(ctx);
        expect(html.match(/class="ticket"/g)).toHaveLength(15);
        expect(html.match(/<symbol/g)).toHaveLength(1);
        expect(html.match(/class="sheet"/g)).toHaveLength(3);
        expect(html).toContain('Cabaz &lt;de&gt; Natal');
        expect(html).toContain('e mais 1');
        expect(html).toContain('12/2026');
        expect(html).not.toContain('red;}');
    });

    it('marks the numbers already sold on both papers', () => {
        const sold = [3, 7, 99];
        const tickets = ticketsHtml({ ...ctx, sold });
        expect(tickets.match(/class="ticket taken"/g)).toHaveLength(2);
        expect(tickets).toContain('N.º 3</span> <span class="sold">VENDIDO');
        expect(recordSheetHtml({ ...ctx, sold }).match(/JÁ VENDIDO/g)).toHaveLength(2);
        expect(ticketsHtml(ctx)).not.toContain('>VENDIDO');
    });

    it('gives the seller a line per number and caps one print job', () => {
        expect(recordSheetHtml({ ...ctx, to: 60 }).match(/<td class="n">/g)).toHaveLength(60);
        expect(recordSheetHtml({ ...ctx, to: 5000 }).match(/<td class="n">/g)).toHaveLength(MAX_PRINT);
    });
});

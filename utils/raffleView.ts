import { lastNumber, type NumberRange } from '../convex/lib/raffles/numbers';
import { isDrawn, type Prize, type RaffleStatus } from '../convex/lib/raffles/rules';

/** What the raffle screens say and show, worked out without React so it can be tested. */

export const rafflePath = (slug: string) => `/sorteios/${encodeURIComponent(slug)}`;

export const formatMoney = (value: number) => value.toLocaleString('pt-PT', { style: 'currency', currency: 'EUR' });

export const priceLabel = (price: number) => (price > 0 ? `${formatMoney(price)} cada número` : 'Participação grátis');

export const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export const STATUS_LABEL: Record<RaffleStatus, string> = { draft: 'Rascunho', open: 'Vendas abertas', drawn: 'Sorteado', cancelled: 'Anulado' };

/** The badge: between the first prize and the last it is neither selling nor finished. */
export function phaseLabel(status: RaffleStatus, drawnCount: number): string {
    return status === 'open' && drawnCount > 0 ? 'Sorteio a decorrer' : STATUS_LABEL[status];
}

/** Never "100%" with a number left, nor "0%" with one sold. */
export function percentSold(sold: number, total: number): number {
    if (total <= 0 || sold <= 0) return 0;
    if (sold >= total) return 100;
    return Math.min(99, Math.max(1, Math.round((sold / total) * 100)));
}

export const BLOCK = 100;

/** The grid's pages: one hundred numbers each. */
export function blocks(range: NumberRange): { from: number; to: number }[] {
    const out: { from: number; to: number }[] = [];
    for (let from = range.firstNumber; from <= lastNumber(range); from += BLOCK) {
        out.push({ from, to: Math.min(from + BLOCK - 1, lastNumber(range)) });
    }
    return out;
}

export const blockOf = (range: NumberRange, n: number) => Math.floor((n - range.firstNumber) / BLOCK);

/** How many numbers will be in for the next prize, as the server will count them. */
export function entering(
    raffle: { ticketPrice: number; soldCount: number; paidCount: number; prizes: readonly Prize[]; winners: readonly { prizeId: string; paid: boolean }[] },
    options: { includeUnpaid: boolean; allowRepeat: boolean },
): number {
    const everyone = options.includeUnpaid || raffle.ticketPrice === 0;
    const pool = everyone ? raffle.soldCount : raffle.paidCount;
    if (options.allowRepeat) return pool;
    const paidById = new Map(raffle.winners.map((w) => [w.prizeId, w.paid]));
    const out = new Set(raffle.prizes.filter((p) => isDrawn(p) && (everyone || paidById.get(p.id))).map((p) => p.winningNumber));
    return Math.max(0, pool - out.size);
}

export interface PublicPrize {
    id: string;
    name: string;
    winningNumber?: number;
    drawnAt?: number;
    poolSize?: number;
    /** Numbers a second draw of this prize set aside. */
    setAside: number[];
}

export interface CheckResult {
    tone: 'win' | 'lose' | 'wait' | 'invalid';
    text: string;
}

/** "O meu número": the answer for one ticket, from what is already public. */
export function checkNumber(raffle: NumberRange & { prizes: readonly PublicPrize[] }, text: string): CheckResult | null {
    const trimmed = text.trim();
    if (!trimmed) return null;
    const n = /^\d+$/.test(trimmed) ? Number(trimmed) : NaN;
    if (!Number.isInteger(n) || n < raffle.firstNumber || n > lastNumber(raffle)) {
        return { tone: 'invalid', text: `Os números deste sorteio vão do ${raffle.firstNumber} ao ${lastNumber(raffle)}. Confirme no seu bilhete.` };
    }
    const won = raffle.prizes.filter((p) => p.winningNumber === n);
    if (won.length) return { tone: 'win', text: `Parabéns! O ${n} ganhou: ${won.map((p) => p.name).join(' e ')}. Guarde o bilhete e fale com a organização.` };
    const aside = raffle.prizes.find((p) => p.setAside.includes(n));
    if (aside) return { tone: 'lose', text: `O ${n} saiu primeiro, mas «${aside.name}» foi sorteado de novo. Fale com a organização para saber porquê.` };
    const missing = raffle.prizes.filter((p) => p.winningNumber === undefined).length;
    if (missing === raffle.prizes.length) return { tone: 'wait', text: `O sorteio ainda não começou. Guarde o bilhete n.º ${n}.` };
    if (missing) return { tone: 'wait', text: `O ${n} ainda não saiu. ${missing === 1 ? 'Falta sortear 1 prémio' : `Faltam ${missing} prémios por sortear`}.` };
    return { tone: 'lose', text: `O ${n} não foi premiado desta vez. Obrigado por ajudar!` };
}

export const revealKey = (p: PublicPrize) => `${p.id}:${p.winningNumber}:${p.drawnAt}`;

/**
 * Results the big screen has not shown yet, in the order to announce them:
 * as they were drawn and, when several came at once, from the last prize to
 * the first, so the best one closes the evening.
 */
export function pendingReveals(prizes: readonly PublicPrize[], shown: ReadonlySet<string>): PublicPrize[] {
    return prizes
        .map((prize, index) => ({ prize, index }))
        .filter(({ prize }) => prize.winningNumber !== undefined && !shown.has(revealKey(prize)))
        .sort((a, b) => (a.prize.drawnAt ?? 0) - (b.prize.drawnAt ?? 0) || b.index - a.index)
        .map(({ prize }) => prize);
}

/** The WhatsApp message: before the draw an invitation, afterwards the results. */
export function raffleShareText(raffle: { title: string; ticketPrice: number; prizes: readonly { name: string; winningNumber?: number }[] }, when: string): string {
    const drawn = raffle.prizes.filter((p) => p.winningNumber !== undefined);
    if (drawn.length) {
        const lines = drawn.slice(0, 10).map((p) => `${p.name}: n.º ${p.winningNumber}`);
        return [`*${raffle.title}*`, 'Números premiados:', ...lines].join('\n');
    }
    const prizes = raffle.prizes.slice(0, 3).map((p) => p.name).join(', ');
    return [`*${raffle.title}*`, `${raffle.prizes.length === 1 ? 'Prémio' : 'Prémios'}: ${prizes}${raffle.prizes.length > 3 ? ' e mais' : ''}`, priceLabel(raffle.ticketPrice), when ? `Sorteio: ${when}` : ''].filter(Boolean).join('\n');
}

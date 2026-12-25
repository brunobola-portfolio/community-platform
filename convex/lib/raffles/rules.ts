import { lastNumber, MAX_TICKETS, type NumberRange } from './numbers';

/**
 * What may change in a raffle, and when. Each check answers with the sentence
 * to show, or null when it is allowed.
 */

export const MAX_PRIZES = 50;
export const MAX_PRICE = 1000;
export const MIN_REASON = 5;

export type RaffleStatus = 'draft' | 'open' | 'drawn' | 'cancelled';

export interface Prize {
    id: string;
    name: string;
    winningNumber?: number;
    drawnAt?: number;
    poolSize?: number;
    redraws?: { number: number; reason: string; at: number }[];
}

export interface RaffleState {
    status: RaffleStatus;
    prizes: readonly Prize[];
}

export const isDrawn = (prize: Prize) => prize.winningNumber !== undefined;
export const hasDraws = (raffle: RaffleState) => raffle.prizes.some(isDrawn);

/** Why numbers cannot be sold (or a sale taken back) now. */
export function salesProblem(raffle: RaffleState): string | null {
    if (hasDraws(raffle) || raffle.status === 'drawn') return 'As vendas fecharam com o primeiro prémio sorteado. Já não se vendem nem se anulam números.';
    if (raffle.status === 'draft') return 'As vendas ainda não estão abertas. Carregue primeiro em «Abrir vendas».';
    if (raffle.status === 'cancelled') return 'Este sorteio foi anulado. Reabra-o para voltar a vender.';
    return null;
}

export function fieldsProblem(fields: NumberRange & { ticketPrice: number }): string | null {
    const { firstNumber, ticketCount, ticketPrice } = fields;
    if (!Number.isInteger(ticketCount) || ticketCount < 2 || ticketCount > MAX_TICKETS) return `Um sorteio tem entre 2 e ${MAX_TICKETS} números.`;
    if (!Number.isInteger(firstNumber) || firstNumber < 0 || firstNumber > 100000) return 'O primeiro número vai de 0 a 100000.';
    if (!Number.isFinite(ticketPrice) || ticketPrice < 0 || ticketPrice > MAX_PRICE) return `O preço de cada número vai de 0 a ${MAX_PRICE} €.`;
    return null;
}

export interface SoldSpan {
    /** Lowest and highest number sold; undefined when nothing was. */
    lowest?: number;
    highest?: number;
    paidCount: number;
}

/** Numbers and price are printed on paper: they only move while no sale depends on them. */
export function tariffProblem(current: NumberRange & { ticketPrice: number } & RaffleState, next: NumberRange & { ticketPrice: number }, sold: SoldSpan): string | null {
    const rangeChanged = next.firstNumber !== current.firstNumber || next.ticketCount !== current.ticketCount;
    const priceChanged = next.ticketPrice !== current.ticketPrice;
    if (!rangeChanged && !priceChanged) return null;
    if (hasDraws(current)) return 'O sorteio já começou: os números e o preço já não mudam.';
    if (priceChanged && current.ticketPrice === 0 && sold.lowest !== undefined) return 'Já há números entregues neste sorteio grátis. Para pôr um preço, anule primeiro essas entregas.';
    if (priceChanged && sold.paidCount > 0) return 'Já há números pagos ao preço atual. Para mudar o preço, desmarque primeiro esses pagamentos.';
    if (sold.lowest !== undefined && sold.lowest < next.firstNumber) return `O número ${sold.lowest} já está vendido. O primeiro número não pode ser maior do que esse.`;
    if (sold.highest !== undefined && sold.highest > lastNumber(next)) return `O número ${sold.highest} já está vendido. Os números têm de chegar pelo menos até esse.`;
    return null;
}

export type MergedPrizes = { prizes: Prize[]; error?: undefined } | { prizes?: undefined; error: string };

/** Whatever an edit did, every drawn prize is still in its place with the same id, name and number. */
export const resultsKept = (before: readonly Prize[], after: readonly Prize[]) =>
    before.every((prize, i) => !isDrawn(prize)
        || (after[i]?.id === prize.id && after[i].name === prize.name && after[i].winningNumber === prize.winningNumber));

/** Applies the edited list, keeping every result where it was announced. */
export function mergePrizes(current: readonly Prize[], next: readonly { id?: string; name: string }[]): MergedPrizes {
    const cleaned = next.map((p) => ({ id: p.id, name: p.name.trim() })).filter((p) => p.name);
    if (!cleaned.length) return { error: 'Escreva pelo menos um prémio.' };
    if (cleaned.length > MAX_PRIZES) return { error: `Um sorteio tem no máximo ${MAX_PRIZES} prémios.` };
    if (cleaned.some((p) => p.name.length > 120)) return { error: 'O nome de cada prémio tem no máximo 120 caracteres.' };
    const ids = cleaned.flatMap((p) => (p.id === undefined ? [] : [p.id]));
    // The second copy would push a drawn prize, result included, to another place
    if (new Set(ids).size !== ids.length) return { error: 'O mesmo prémio foi enviado duas vezes. Atualize a página e tente de novo.' };
    for (const [i, prize] of current.entries()) {
        if (!isDrawn(prize)) continue;
        if (cleaned[i]?.id !== prize.id || cleaned[i].name !== prize.name) {
            return { error: `«${prize.name}» já foi sorteado: não se muda o nome, a ordem nem se retira.` };
        }
    }
    if (current.length && current.every(isDrawn) && cleaned.length !== current.length) {
        return { error: 'Todos os prémios já foram sorteados. Para outro prémio, crie um sorteio novo.' };
    }
    const known = new Map(current.map((p) => [p.id, p]));
    let counter = Math.max(0, ...current.map((p) => Number(/^p(\d+)$/.exec(p.id)?.[1] ?? 0)));
    const prizes = cleaned.map((p) => {
        const existing = p.id === undefined ? undefined : known.get(p.id);
        return existing ? { ...existing, name: p.name } : { id: `p${++counter}`, name: p.name };
    });
    if (!resultsKept(current, prizes)) return { error: 'Essa alteração mexia num prémio já sorteado. Não se gravou nada.' };
    return { prizes };
}

export type StatusChange = 'draft' | 'open' | 'cancelled';

/** Why a raffle cannot go to `next`. "drawn" is never chosen: it comes with the last prize. */
export function statusProblem(raffle: RaffleState & { soldCount: number }, next: StatusChange): string | null {
    if (raffle.status === next) return null;
    if (hasDraws(raffle)) return 'Já há prémios sorteados. O sorteio tem de ir até ao fim.';
    if (next === 'draft' && raffle.soldCount > 0) return 'Já há números vendidos. Para parar as vendas, use «Anular sorteio».';
    return null;
}

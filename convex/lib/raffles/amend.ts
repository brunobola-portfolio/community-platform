import { MIN_REASON, type Prize } from './rules';
import type { TicketRow } from './totals';

/**
 * Changing who has a number, or whether it was paid, after that number won.
 * It is allowed, because names do get misspelt, but only in writing, and the
 * ticket keeps what it said before.
 */

export const MAX_REASON = 300;

export interface TicketRecord extends Omit<TicketRow, 'number'> {
    at: number;
    by: string;
    reason: string;
}

export interface AmendableTicket extends TicketRow {
    /** Only ever added to. */
    history?: TicketRecord[];
}

export type TicketEdit = Partial<Omit<TicketRow, 'number'>>;

export interface TicketChange<T> {
    ticket: T;
    won: boolean;
    patch: TicketEdit & { history?: TicketRecord[] };
}

export type Amended<T> = { changes: TicketChange<T>[]; error?: undefined } | { changes?: undefined; error: string };

/** Every number that came out for a prize, also the ones a second draw set aside. */
export const wonNumbers = (prizes: readonly Prize[]) =>
    new Set(prizes.flatMap((p) => [...(p.winningNumber === undefined ? [] : [p.winningNumber]), ...(p.redraws ?? []).map((r) => r.number)]));

/** The reason, trimmed, or undefined when it is too short to explain anything. */
export function validReason(reason: string | undefined): string | undefined {
    const text = reason?.trim() ?? '';
    return text.length >= MIN_REASON && text.length <= MAX_REASON ? text : undefined;
}

/** What to write for each ticket. Tickets that already say the same are left out. */
export function amendTickets<T extends AmendableTicket>(
    prizes: readonly Prize[],
    tickets: readonly T[],
    edit: TicketEdit,
    why: { reason?: string; by: string; at: number },
): Amended<T> {
    const won = wonNumbers(prizes);
    const keys = Object.keys(edit) as (keyof TicketEdit)[];
    const changed = tickets.filter((t) => keys.some((key) => t[key] !== edit[key]));
    const winner = changed.find((t) => won.has(t.number));
    const reason = validReason(why.reason);
    if (winner && !reason) {
        return { error: `O número ${winner.number} já saiu num prémio. Para o alterar, escreva o motivo (${MIN_REASON} a ${MAX_REASON} letras). Fica registado.` };
    }
    return {
        changes: changed.map((ticket) => {
            if (!won.has(ticket.number)) return { ticket, won: false, patch: { ...edit } };
            const { buyerName, buyerPhone, seller, paid } = ticket;
            const record: TicketRecord = { at: why.at, by: why.by, reason: reason!, buyerName, ...(buyerPhone ? { buyerPhone } : {}), ...(seller ? { seller } : {}), paid };
            return { ticket, won: true, patch: { ...edit, history: [...(ticket.history ?? []), record] } };
        }),
    };
}

/** Deleting the raffle would erase the winners and their history, so it answers to the same rule. */
export function removalProblem(prizes: readonly Prize[], reason: string | undefined): string | null {
    if (!wonNumbers(prizes).size || validReason(reason)) return null;
    return `Este sorteio já tem resultados. Para o apagar, escreva o motivo (${MIN_REASON} a ${MAX_REASON} letras). Fica registado.`;
}

/** The activity log is read by more people than the raffle: a phone typed in a reason stays out of it. */
export const withoutPhones = (text: string) => text.replace(/\+?\d(?:[\s.-]?\d){8,}/g, '[telemóvel]');

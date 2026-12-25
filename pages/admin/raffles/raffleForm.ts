import { formatDateForInput } from '../constants';
import type { PrizeDraft } from './PrizesEditor';
import type { AdminRaffle } from './types';
import type { Id } from '../../../convex/_generated/dataModel';

/** The form as typed: text everywhere, so an empty field is empty and not zero. */
export interface RaffleForm {
    title: string;
    prizes: PrizeDraft[];
    ticketCount: string;
    price: string;
    drawDate: string;
    firstNumber: string;
    description: string;
    permitReference: string;
    clubId: string;
    eventId: string;
    imageUrl: string;
}

export function formOf(raffle?: AdminRaffle): RaffleForm {
    return {
        title: raffle?.title ?? '',
        prizes: raffle?.prizes.map(p => ({ id: p.id, name: p.name, locked: p.winningNumber !== undefined })) ?? [{ name: '', locked: false }],
        ticketCount: String(raffle?.ticketCount ?? 200),
        price: String(raffle?.ticketPrice ?? 1).replace('.', ','),
        drawDate: formatDateForInput(raffle?.drawDate),
        firstNumber: String(raffle?.firstNumber ?? 1),
        description: raffle?.description ?? '',
        permitReference: raffle?.permitReference ?? '',
        clubId: raffle?.clubId ?? '',
        eventId: raffle?.eventId ?? '',
        imageUrl: raffle?.imageUrl ?? '',
    };
}

/** "1,50", "1.50" and "" (free); NaN when it is not a price. */
export function parsePrice(text: string): number {
    const compact = text.replace(/[€\s]/g, '').replace(',', '.');
    if (compact === '') return 0;
    return /^\d+(\.\d{1,2})?$/.test(compact) ? Number(compact) : NaN;
}

/** The first thing missing, in words, before asking the server. */
export function formProblem(form: RaffleForm, mustPickClub: boolean): string | null {
    if (!form.title.trim()) return 'Escreva o nome do sorteio.';
    if (!form.prizes.some(p => p.name.trim())) return 'Escreva pelo menos um prémio.';
    if (!/^\d+$/.test(form.ticketCount.trim())) return 'Escreva quantos números quer vender.';
    if (!/^\d+$/.test(form.firstNumber.trim())) return 'Escreva o primeiro número (normalmente 1).';
    if (Number.isNaN(parsePrice(form.price))) return 'Escreva o preço em euros, por exemplo 1 ou 1,50. Vazio ou 0 é grátis.';
    if (mustPickClub && !form.clubId) return 'Escolha o clube do sorteio.';
    return null;
}

/** What the mutations take. The image only travels when it changed. */
export function toFields(form: RaffleForm, original: RaffleForm) {
    return {
        title: form.title.trim(),
        description: form.description.trim() || undefined,
        clubId: (form.clubId || undefined) as Id<'clubs'> | undefined,
        eventId: (form.eventId || undefined) as Id<'events'> | undefined,
        externalImage: form.imageUrl === original.imageUrl ? undefined : form.imageUrl,
        ticketPrice: parsePrice(form.price),
        firstNumber: Number(form.firstNumber),
        ticketCount: Number(form.ticketCount),
        drawDate: form.drawDate || undefined,
        prizes: form.prizes.map(({ id, name }) => ({ id, name })),
        permitReference: form.permitReference.trim() || undefined,
    };
}

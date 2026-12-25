import { csvCell } from './registrationsCsv';
import type { TicketRow } from '../convex/lib/raffles/totals';

/** Every number sold, ready for Excel in Portuguese (see registrationsCsv for the separator and the byte order mark). */
export function raffleCsv(rows: readonly (TicketRow & { createdAt: number })[], price: number): string {
    const header = ['Número', 'Nome', 'Telemóvel', 'Vendedor', 'Valor (€)', 'Pago', 'Vendido em'];
    const lines = rows.map((r) => [
        r.number,
        r.buyerName,
        r.buyerPhone ?? '',
        r.seller ?? '',
        price.toFixed(2).replace('.', ','),
        r.paid ? 'Sim' : 'Não',
        new Date(r.createdAt).toLocaleString('pt-PT'),
    ]);
    return `\uFEFF${[header, ...lines].map((line) => line.map(csvCell).join(';')).join('\r\n')}\r\n`;
}

export const raffleCsvName = (slug: string, now: Date = new Date()) => `sorteio-${slug}-${now.toISOString().slice(0, 10)}.csv`;

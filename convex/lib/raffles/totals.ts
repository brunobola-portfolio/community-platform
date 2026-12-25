/** Money and buyers, computed once for the server, the screen and the spreadsheet. */

export interface TicketRow {
    number: number;
    buyerName: string;
    buyerPhone?: string;
    seller?: string;
    paid: boolean;
}

export interface SellerTotal {
    seller: string;
    sold: number;
    paid: number;
    received: number;
    pending: number;
}

export interface RaffleTotals {
    sold: number;
    paid: number;
    received: number;
    pending: number;
    sellers: SellerTotal[];
}

export const NO_SELLER = 'Sem vendedor';

/** Counted in cents: 0.1 + 0.2 has no place in a cash box. */
export const amount = (count: number, price: number) => (Math.round(price * 100) * count) / 100;

/** "João", "joao " and "JOÃO" are the same person at the table. */
const personKey = (value: string | undefined) =>
    (value ?? '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ');

export function raffleTotals(rows: readonly TicketRow[], price: number): RaffleTotals {
    const sellers = new Map<string, { seller: string; sold: number; paid: number }>();
    let paid = 0;
    for (const row of rows) {
        const key = personKey(row.seller);
        const entry = sellers.get(key) ?? { seller: row.seller?.trim() || NO_SELLER, sold: 0, paid: 0 };
        entry.sold++;
        if (row.paid) { entry.paid++; paid++; }
        sellers.set(key, entry);
    }
    const money = (s: { sold: number; paid: number }) => ({ received: amount(s.paid, price), pending: amount(s.sold - s.paid, price) });
    return {
        sold: rows.length,
        paid,
        ...money({ sold: rows.length, paid }),
        sellers: [...sellers.values()]
            .map((s) => ({ ...s, ...money(s) }))
            .sort((a, b) => b.pending - a.pending || b.sold - a.sold || a.seller.localeCompare(b.seller, 'pt')),
    };
}

export interface BuyerGroup {
    buyerName: string;
    buyerPhone?: string;
    seller?: string;
    numbers: number[];
}

/** One line per person instead of one per number: that is who has to pay. */
export function groupByBuyer(rows: readonly TicketRow[]): BuyerGroup[] {
    const groups = new Map<string, BuyerGroup>();
    for (const row of rows) {
        const key = [personKey(row.buyerName), (row.buyerPhone ?? '').replace(/\D/g, ''), personKey(row.seller)].join('|');
        const group = groups.get(key);
        if (group) group.numbers.push(row.number);
        else groups.set(key, { buyerName: row.buyerName, buyerPhone: row.buyerPhone, seller: row.seller, numbers: [row.number] });
    }
    return [...groups.values()]
        .map((g) => ({ ...g, numbers: g.numbers.sort((a, b) => a - b) }))
        .sort((a, b) => a.buyerName.localeCompare(b.buyerName, 'pt'));
}

/** Matches a name, a seller, a phone or an exact number, ignoring accents. */
export function matchesSearch(row: TicketRow, query: string): boolean {
    const q = personKey(query);
    if (!q) return false;
    const digits = query.replace(/\D/g, '');
    if (/^\d+$/.test(q) && row.number === Number(q)) return true;
    if (digits.length >= 4 && (row.buyerPhone ?? '').replace(/\D/g, '').includes(digits)) return true;
    return !/^\d+$/.test(q) && (personKey(row.buyerName).includes(q) || personKey(row.seller).includes(q));
}

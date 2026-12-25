/**
 * Ticket numbers as people write them: "1-50", "3, 7, 12", "10 a 20". Pure and
 * shared, so the dialog shows exactly what the server will sell.
 */

export const MAX_TICKETS = 5000;
/** One notebook at a time: keeps a sale well inside a single transaction. */
export const MAX_PER_SALE = 500;

export interface NumberRange {
    firstNumber: number;
    ticketCount: number;
}

export const lastNumber = (range: NumberRange) => range.firstNumber + range.ticketCount - 1;

export const inRange = (range: NumberRange, n: number) =>
    Number.isInteger(n) && n >= range.firstNumber && n <= lastNumber(range);

export type ParsedNumbers = { numbers: number[]; error?: undefined } | { numbers?: undefined; error: string };

/** Reads numbers and ranges, without repeats and in order; the first problem comes back as a sentence. */
export function parseNumbers(text: string, range: NumberRange): ParsedNumbers {
    const compact = text.trim().toLowerCase().replace(/(\d)\s*(?:[-–—]|\s(?:a|até|ate)\s)\s*(?=\d)/g, '$1-');
    const parts = compact.split(/[\s,;]+|\se\s/).filter((p) => p && p !== 'e');
    if (!parts.length) return { error: 'Escreva um número ou um intervalo, por exemplo 1-50.' };
    const found = new Set<number>();
    for (const part of parts) {
        const match = /^(\d{1,7})(?:-(\d{1,7}))?$/.exec(part);
        if (!match) return { error: `Não percebi «${part}». Escreva números e intervalos, por exemplo 1-50, 63.` };
        const a = Number(match[1]);
        const b = match[2] === undefined ? a : Number(match[2]);
        const [from, to] = a <= b ? [a, b] : [b, a];
        if (!inRange(range, from) || !inRange(range, to)) {
            return { error: `Os números deste sorteio vão do ${range.firstNumber} ao ${lastNumber(range)}.` };
        }
        for (let n = from; n <= to; n++) found.add(n);
    }
    if (found.size > MAX_PER_SALE) return { error: `São ${found.size} números. Trate no máximo ${MAX_PER_SALE} de cada vez.` };
    return { numbers: [...found].sort((x, y) => x - y) };
}

/** "1-50, 63 e 70": a list short enough to read out loud. */
export function formatNumbers(numbers: readonly number[], maxGroups = 12): string {
    const sorted = [...new Set(numbers)].sort((a, b) => a - b);
    const groups: string[] = [];
    for (let i = 0; i < sorted.length; i++) {
        const start = sorted[i];
        while (i + 1 < sorted.length && sorted[i + 1] === sorted[i] + 1) i++;
        const end = sorted[i];
        if (end === start) groups.push(String(start));
        else if (end === start + 1) groups.push(String(start), String(end));
        else groups.push(`${start}-${end}`);
    }
    if (groups.length > maxGroups) return `${groups.slice(0, maxGroups).join(', ')} e mais ${groups.length - maxGroups}`;
    if (groups.length < 2) return groups.join('');
    return `${groups.slice(0, -1).join(', ')} e ${groups[groups.length - 1]}`;
}

/** The first `count` numbers nobody has; fewer when they run out. */
export function nextFree(range: NumberRange, taken: ReadonlySet<number>, count: number): number[] {
    const free: number[] = [];
    for (let n = range.firstNumber; n <= lastNumber(range) && free.length < count; n++) {
        if (!taken.has(n)) free.push(n);
    }
    return free;
}

/** What to say when someone else sold a number first. Nothing is ever half saved. */
export function conflictMessage(wanted: readonly number[], taken: readonly number[]): string | null {
    const sold = new Set(taken);
    const clash = wanted.filter((n) => sold.has(n));
    if (!clash.length) return null;
    if (wanted.length === 1) return `O número ${clash[0]} acabou de ser vendido. Escolha outro.`;
    const which = clash.length === 1 ? `O número ${clash[0]} já foi vendido` : `Os números ${formatNumbers(clash)} já foram vendidos`;
    return `${which}. Não se gravou nada: tire-${clash.length === 1 ? 'o' : 'os'} da lista e repita.`;
}

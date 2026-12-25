import { query, mutation } from "./_generated/server";
import type { MutationCtx } from "./_generated/server";
import { ConvexError, v } from "convex/values";
import { validateMaxLength } from "./lib/validation";
import { conflictMessage, formatNumbers, inRange, lastNumber, MAX_PER_SALE, nextFree } from "./lib/raffles/numbers";
import { pickDistinct } from "./lib/raffles/draw";
import { amendTickets, validReason, withoutPhones, type TicketChange, type TicketEdit } from "./lib/raffles/amend";
import type { Access } from "./lib/auth";
import { hasDraws, salesProblem } from "./lib/raffles/rules";
import { groupByBuyer, matchesSearch, raffleTotals, type TicketRow } from "./lib/raffles/totals";
import { actorOf, allTickets, countersOf, logRaffle, readableRaffle, requireRaffle, ticketAt, ticketsByPayment, type Raffle, type Ticket } from "./lib/raffles/store";

/**
 * The numbers of a raffle. A row exists only for a number that was sold, so a
 * free number is simply one without a row, and two people selling the same
 * number at once cannot both win: the second transaction reads the first.
 */

const row = (t: Ticket): TicketRow => ({ number: t.number, buyerName: t.buyerName, buyerPhone: t.buyerPhone, seller: t.seller, paid: t.paid });

/** Numbers sold between two numbers: the grid loads one hundred at a time. */
export const page = query({
    args: { raffleId: v.id("raffles"), from: v.number(), to: v.number() },
    handler: async (ctx, args) => {
        if (!(await readableRaffle(ctx, args.raffleId))) return [];
        const tickets = await ctx.db
            .query("raffleTickets")
            .withIndex("by_raffle_number", (q) => q.eq("raffleId", args.raffleId).gte("number", args.from).lte("number", args.to))
            .take(200);
        return tickets.map(row);
    },
});

/** One print job (MAX_PRINT in utils/rafflePrint.ts). */
const MAX_SOLD_NUMBERS = 500;

/** Which numbers of an interval are sold, so paper printed again does not offer them. Numbers only. */
export const soldNumbers = query({
    args: { raffleId: v.id("raffles"), from: v.number(), to: v.number() },
    handler: async (ctx, args) => {
        if (!(await readableRaffle(ctx, args.raffleId))) return [];
        const tickets = await ctx.db
            .query("raffleTickets")
            .withIndex("by_raffle_number", (q) => q.eq("raffleId", args.raffleId).gte("number", args.from).lte("number", args.to))
            .take(MAX_SOLD_NUMBERS);
        return tickets.map((t) => t.number);
    },
});

const SEARCH_LIMIT = 60;

/** By name, phone, seller or exact number. Accents do not matter, which a search index would not forgive. */
export const search = query({
    args: { raffleId: v.id("raffles"), text: v.string() },
    handler: async (ctx, args) => {
        if (!args.text.trim() || args.text.length > 80 || !(await readableRaffle(ctx, args.raffleId))) return [];
        const tickets = await allTickets(ctx, args.raffleId);
        return tickets.filter((t) => matchesSearch(t, args.text)).slice(0, SEARCH_LIMIT).map(row);
    },
});

/** Who still has to pay, one line per person. */
export const unpaid = query({
    args: { raffleId: v.id("raffles") },
    handler: async (ctx, args) => {
        if (!(await readableRaffle(ctx, args.raffleId))) return [];
        return groupByBuyer((await ticketsByPayment(ctx, args.raffleId, false)).map(row));
    },
});

export const totals = query({
    args: { raffleId: v.id("raffles") },
    handler: async (ctx, args) => {
        const raffle = await readableRaffle(ctx, args.raffleId);
        if (!raffle) return null;
        return raffleTotals((await allTickets(ctx, raffle._id)).map(row), raffle.ticketPrice);
    },
});

/** Every sale, for the spreadsheet. Asked for once, on the button, never subscribed. */
export const exportRows = query({
    args: { raffleId: v.id("raffles") },
    handler: async (ctx, args) => {
        if (!(await readableRaffle(ctx, args.raffleId))) return [];
        return (await allTickets(ctx, args.raffleId)).map((t) => ({ ...row(t), createdAt: t.createdAt }));
    },
});

const pick = v.union(
    v.object({ kind: v.literal("numbers"), numbers: v.array(v.number()) }),
    v.object({ kind: v.literal("next"), count: v.number() }),
    v.object({ kind: v.literal("random"), count: v.number() }),
);

function assertNumbers(raffle: Raffle, numbers: number[]): number[] {
    const unique = [...new Set(numbers)].sort((a, b) => a - b);
    if (!unique.length) throw new ConvexError("Escolha pelo menos um número.");
    if (unique.length > MAX_PER_SALE) throw new ConvexError(`Trate no máximo ${MAX_PER_SALE} números de cada vez.`);
    if (unique.some((n) => !inRange(raffle, n))) throw new ConvexError(`Os números deste sorteio vão do ${raffle.firstNumber} ao ${lastNumber(raffle)}.`);
    return unique;
}

/** Turns "next 10" or "5 at random" into numbers, inside the sale's own transaction. */
async function resolvePick(ctx: MutationCtx, raffle: Raffle, args: { kind: "next" | "random"; count: number }): Promise<number[]> {
    const { kind, count } = args;
    if (!Number.isInteger(count) || count < 1 || count > MAX_PER_SALE) throw new ConvexError(`Escolha entre 1 e ${MAX_PER_SALE} números de cada vez.`);
    const taken = new Set((await allTickets(ctx, raffle._id)).map((t) => t.number));
    const free = nextFree(raffle, taken, kind === "next" ? count : raffle.ticketCount);
    if (free.length < count) throw new ConvexError(free.length ? `Só há ${free.length} ${free.length === 1 ? "número livre" : "números livres"}. Escolha menos.` : "Já não há números livres.");
    return kind === "next" ? free : pickDistinct(free, count).sort((a, b) => a - b);
}

function cleanBuyer(args: { buyerName: string; buyerPhone?: string; seller?: string }) {
    const seller = args.seller?.trim() || undefined;
    // A notebook handed to a seller has no buyers yet: it is his until he says who bought
    const buyerName = args.buyerName.trim() || (seller ? `Caderno de ${seller}` : "");
    if (!buyerName) throw new ConvexError("Escreva o nome de quem comprou (ou o do vendedor, se for um caderno).");
    const buyerPhone = args.buyerPhone?.trim() || undefined;
    validateMaxLength(buyerName, "nome", 100);
    validateMaxLength(seller ?? "", "vendedor", 80);
    validateMaxLength(buyerPhone ?? "", "telemóvel", 40);
    return { buyerName, buyerPhone, seller };
}

/** Sells the numbers, all or none. Returns them, since "next" and "at random" are decided here. */
export const sell = mutation({
    args: {
        raffleId: v.id("raffles"),
        pick,
        buyerName: v.string(),
        buyerPhone: v.optional(v.string()),
        seller: v.optional(v.string()),
        paid: v.boolean(),
    },
    handler: async (ctx, args) => {
        const { raffle } = await requireRaffle(ctx, args.raffleId);
        const problem = salesProblem(raffle);
        if (problem) throw new ConvexError(problem);
        const buyer = cleanBuyer(args);
        const numbers = args.pick.kind === "numbers" ? assertNumbers(raffle, args.pick.numbers) : await resolvePick(ctx, raffle, args.pick);
        const existing = await Promise.all(numbers.map((n) => ticketAt(ctx, raffle._id, n)));
        const conflict = conflictMessage(numbers, existing.flatMap((t) => (t ? [t.number] : [])));
        if (conflict) throw new ConvexError(conflict);
        const counters = await countersOf(ctx, raffle);
        const paid = args.paid || raffle.ticketPrice === 0;
        const now = Date.now();
        for (const number of numbers) await ctx.db.insert("raffleTickets", { raffleId: raffle._id, number, ...buyer, paid, createdAt: now });
        await ctx.db.patch(raffle._id, { soldCount: counters.soldCount + numbers.length, paidCount: counters.paidCount + (paid ? numbers.length : 0), updatedAt: now });
        return { numbers };
    },
});

/** The sold tickets among these numbers; refuses when none was sold. */
async function soldAmong(ctx: MutationCtx, raffle: Raffle, numbers: number[]): Promise<Ticket[]> {
    const wanted = assertNumbers(raffle, numbers);
    const tickets = (await Promise.all(wanted.map((n) => ticketAt(ctx, raffle._id, n)))).filter((t): t is Ticket => t !== null);
    if (!tickets.length) throw new ConvexError(wanted.length === 1 ? `O número ${wanted[0]} não está vendido.` : "Nenhum desses números está vendido.");
    return tickets;
}

const plural = (n: number) => `${n} ${n === 1 ? "número" : "números"}`;

/**
 * Writes an edit to the tickets. A number that won a prize needs a written
 * reason; the ticket keeps what it said before and the log says why.
 */
async function amend(ctx: MutationCtx, access: Access, raffle: Raffle, tickets: Ticket[], edit: TicketEdit, reason: string | undefined): Promise<TicketChange<Ticket>[]> {
    const result = amendTickets(raffle.prizes, tickets, edit, { reason, by: actorOf(access), at: Date.now() });
    if (result.error !== undefined) throw new ConvexError(result.error);
    for (const { ticket, patch } of result.changes) await ctx.db.patch(ticket._id, patch);
    const what = edit.paid === undefined ? "dados do comprador corrigidos" : edit.paid ? "marcado como pago" : "marcado por pagar";
    for (const { ticket } of result.changes.filter((c) => c.won)) {
        await logRaffle(ctx, access, "update", `${raffle.title}: número premiado ${ticket.number}, ${what}. Motivo: ${withoutPhones(validReason(reason)!)}`);
    }
    const others = result.changes.filter((c) => !c.won).map((c) => c.ticket.number);
    // Once numbers were drawn, who paid decides who could win: it leaves a trace
    if (others.length && hasDraws(raffle)) {
        await logRaffle(ctx, access, "update", `${raffle.title}: ${plural(others.length)} (${formatNumbers(others)}), ${what} depois do primeiro prémio`);
    }
    return result.changes;
}

export const setPaid = mutation({
    args: { raffleId: v.id("raffles"), numbers: v.array(v.number()), paid: v.boolean(), reason: v.optional(v.string()) },
    handler: async (ctx, args) => {
        const { access, raffle } = await requireRaffle(ctx, args.raffleId);
        if (raffle.ticketPrice === 0) throw new ConvexError("Este sorteio é grátis: não há pagamentos a marcar.");
        const tickets = await soldAmong(ctx, raffle, args.numbers);
        const counters = await countersOf(ctx, raffle);
        const changed = (await amend(ctx, access, raffle, tickets, { paid: args.paid }, args.reason)).length;
        await ctx.db.patch(raffle._id, { soldCount: counters.soldCount, paidCount: counters.paidCount + (args.paid ? changed : -changed), updatedAt: Date.now() });
        return { changed, notSold: new Set(args.numbers).size - tickets.length };
    },
});

/** Corrects the name, phone or seller of numbers already sold. */
export const correct = mutation({
    args: { raffleId: v.id("raffles"), numbers: v.array(v.number()), buyerName: v.string(), buyerPhone: v.optional(v.string()), seller: v.optional(v.string()), reason: v.optional(v.string()) },
    handler: async (ctx, args) => {
        const { access, raffle } = await requireRaffle(ctx, args.raffleId);
        const buyer = cleanBuyer(args);
        const tickets = await soldAmong(ctx, raffle, args.numbers);
        return { changed: (await amend(ctx, access, raffle, tickets, buyer, args.reason)).length };
    },
});

/** What a winning ticket said before each change, for whoever runs the raffle. */
export const history = query({
    args: { raffleId: v.id("raffles"), number: v.number() },
    handler: async (ctx, args) => {
        if (!(await readableRaffle(ctx, args.raffleId))) return [];
        return (await ticketAt(ctx, args.raffleId, args.number))?.history ?? [];
    },
});

/** Takes a sale back: the numbers are free again. */
export const voidSale = mutation({
    args: { raffleId: v.id("raffles"), numbers: v.array(v.number()) },
    handler: async (ctx, args) => {
        const { access, raffle } = await requireRaffle(ctx, args.raffleId);
        // A cancelled raffle still lets the board clear the sales it is refunding, but never after a prize came out
        const problem = raffle.status === "cancelled" && !hasDraws(raffle) ? null : salesProblem(raffle);
        if (problem) throw new ConvexError(problem);
        const tickets = await soldAmong(ctx, raffle, args.numbers);
        const counters = await countersOf(ctx, raffle);
        const paid = tickets.filter((t) => t.paid).length;
        for (const t of tickets) await ctx.db.delete(t._id);
        await ctx.db.patch(raffle._id, { soldCount: counters.soldCount - tickets.length, paidCount: counters.paidCount - paid, updatedAt: Date.now() });
        await logRaffle(ctx, access, "update", `${raffle.title}: venda anulada, ${plural(tickets.length)} (${formatNumbers(tickets.map((t) => t.number))})${paid ? `, ${paid} já pagos` : ""}`);
        return { freed: tickets.length };
    },
});

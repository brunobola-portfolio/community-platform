import { mutation } from "./_generated/server";
import type { MutationCtx } from "./_generated/server";
import { ConvexError, v } from "convex/values";
import { validateMaxLength } from "./lib/validation";
import { drawWinners } from "./lib/raffles/draw";
import { withoutPhones } from "./lib/raffles/amend";
import { isDrawn, MIN_REASON } from "./lib/raffles/rules";
import { allTickets, logRaffle, requireRaffle, ticketsByPayment, type Raffle } from "./lib/raffles/store";

/**
 * The draw happens here and only here. A screen shows what this wrote, a
 * result is never replaced without a written reason, and every draw is logged
 * with the prize, the number and how many numbers were in.
 */

const options = {
    /** Sold but not paid numbers only enter when the board says so. */
    includeUnpaid: v.boolean(),
    /** Off by default: each number wins one prize at most. */
    allowRepeat: v.boolean(),
};

async function numbersIn(ctx: MutationCtx, raffle: Raffle, includeUnpaid: boolean): Promise<number[]> {
    // Nobody pays for a free draw, so nobody is left out for not paying
    const everyone = includeUnpaid || raffle.ticketPrice === 0;
    const tickets = everyone ? await allTickets(ctx, raffle._id) : await ticketsByPayment(ctx, raffle._id, true);
    return tickets.map((t) => t.number);
}

const entered = (poolSize: number, includeUnpaid: boolean, raffle: Raffle) =>
    `entraram ${poolSize} ${poolSize === 1 ? "número" : "números"}${raffle.ticketPrice > 0 && includeUnpaid ? ", incluindo por pagar" : ""}`;

/** Draws one prize, or every prize still missing. The first one closes the sales. */
export const draw = mutation({
    args: { raffleId: v.id("raffles"), prizeId: v.optional(v.string()), ...options },
    handler: async (ctx, args) => {
        const { access, raffle } = await requireRaffle(ctx, args.raffleId);
        if (raffle.status === "draft") throw new ConvexError("Abra primeiro as vendas: só um sorteio aberto se pode sortear.");
        if (raffle.status === "cancelled") throw new ConvexError("Este sorteio foi anulado. Reabra-o para sortear.");
        const target = args.prizeId === undefined ? undefined : raffle.prizes.find((p) => p.id === args.prizeId);
        if (args.prizeId !== undefined && !target) throw new ConvexError("Esse prémio já não existe. Atualize a página.");
        if (target && isDrawn(target)) throw new ConvexError(`Este prémio já foi sorteado: saiu o número ${target.winningNumber}.`);
        const missing = target ? [target] : raffle.prizes.filter((p) => !isDrawn(p));
        if (!missing.length) throw new ConvexError("Todos os prémios já foram sorteados.");
        const outcome = drawWinners({
            pool: await numbersIn(ctx, raffle, args.includeUnpaid),
            prizes: missing.length,
            alreadyWon: raffle.prizes.flatMap((p) => (p.winningNumber === undefined ? [] : [p.winningNumber])),
            allowRepeat: args.allowRepeat,
        });
        if (outcome.error !== undefined) throw new ConvexError(outcome.error);
        const now = Date.now();
        const results = new Map(missing.map((p, i) => [p.id, outcome.winners[i]]));
        const prizes = raffle.prizes.map((p) => {
            const won = results.get(p.id);
            return won ? { ...p, winningNumber: won.number, poolSize: won.poolSize, drawnAt: now } : p;
        });
        await ctx.db.patch(raffle._id, { prizes, status: prizes.every(isDrawn) ? "drawn" : "open", updatedAt: now });
        for (const p of missing) {
            const won = results.get(p.id)!;
            await logRaffle(ctx, access, "update", `Prémio sorteado em ${raffle.title}: ${p.name}, saiu o número ${won.number} (${entered(won.poolSize, args.includeUnpaid, raffle)})`);
        }
        return { winners: missing.map((p) => ({ prizeId: p.id, number: results.get(p.id)!.number })) };
    },
});

/** Draws a prize again. The number set aside and the reason stay with the raffle and in the log. */
export const redraw = mutation({
    args: { raffleId: v.id("raffles"), prizeId: v.string(), reason: v.string(), expectedNumber: v.number(), ...options },
    handler: async (ctx, args) => {
        const { access, raffle } = await requireRaffle(ctx, args.raffleId);
        const prize = raffle.prizes.find((p) => p.id === args.prizeId);
        if (!prize || prize.winningNumber === undefined) throw new ConvexError("Este prémio ainda não foi sorteado.");
        // Two people pressing at once must not throw away a result nobody has seen
        if (prize.winningNumber !== args.expectedNumber) throw new ConvexError(`Este prémio acabou de ser sorteado de novo: saiu o número ${prize.winningNumber}.`);
        const reason = args.reason.trim();
        if (reason.length < MIN_REASON) throw new ConvexError("Escreva o motivo para voltar a sortear. Fica registado.");
        validateMaxLength(reason, "motivo", 300);
        const previous = prize.winningNumber;
        const redraws = [...(prize.redraws ?? []), { number: previous, reason, at: Date.now() }];
        const outcome = drawWinners({
            pool: await numbersIn(ctx, raffle, args.includeUnpaid),
            prizes: 1,
            alreadyWon: raffle.prizes.flatMap((p) => (p.id === prize.id || p.winningNumber === undefined ? [] : [p.winningNumber])),
            excluded: redraws.map((r) => r.number),
            allowRepeat: args.allowRepeat,
        });
        if (outcome.error !== undefined) throw new ConvexError(outcome.error);
        const [won] = outcome.winners;
        const prizes = raffle.prizes.map((p) => (p.id === prize.id ? { ...p, winningNumber: won.number, poolSize: won.poolSize, drawnAt: Date.now(), redraws } : p));
        await ctx.db.patch(raffle._id, { prizes, updatedAt: Date.now() });
        await logRaffle(ctx, access, "update", `Prémio sorteado de novo em ${raffle.title}: ${prize.name}, saiu o número ${won.number} em vez do ${previous} (${entered(won.poolSize, args.includeUnpaid, raffle)}). Motivo: ${withoutPhones(reason)}`);
        return { number: won.number };
    },
});

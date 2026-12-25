import { query, mutation } from "./_generated/server";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import { ConvexError, v } from "convex/values";
import type { Infer } from "convex/values";
import type { Id } from "./_generated/dataModel";
import { eventsOfClubs, getAccess, requireArea, type Access } from "./lib/auth";
import { canUse, inClubScope } from "./lib/permissions";
import { cleanupStorageOnDelete, reconcileImageUpdate } from "./lib/cascade";
import { retainUrl } from "./lib/uploads";
import { parseEventDate } from "./lib/time";
import { uniqueSlug, validateMaxLength, validateRequired } from "./lib/validation";
import { removalProblem, validReason, withoutPhones, wonNumbers } from "./lib/raffles/amend";
import { formatNumbers } from "./lib/raffles/numbers";
import { fieldsProblem, hasDraws, isDrawn, mergePrizes, salesProblem, statusProblem, tariffProblem } from "./lib/raffles/rules";
import { allTickets, countersOf, logRaffle, readableRaffle, requireRaffle, soldSpan, ticketAt, type Raffle } from "./lib/raffles/store";

/**
 * Prize draws with numbered tickets. This module holds the raffle and its
 * public page; the numbers are in raffleTickets.ts and the draw in
 * raffleDraws.ts. Buyers and sellers never leave the backoffice.
 */

const fields = v.object({
    title: v.string(),
    description: v.optional(v.string()),
    clubId: v.optional(v.id("clubs")),
    eventId: v.optional(v.id("events")),
    /** '' removes the image; leave out to keep it. */
    externalImage: v.optional(v.string()),
    ticketPrice: v.number(),
    firstNumber: v.number(),
    ticketCount: v.number(),
    drawDate: v.optional(v.string()),
    prizes: v.array(v.object({ id: v.optional(v.string()), name: v.string() })),
    permitReference: v.optional(v.string()),
});

const imageOf = async (ctx: QueryCtx, raffle: Raffle) =>
    raffle.image ? await ctx.storage.getUrl(raffle.image) : raffle.externalImage;

/** Checks what the form sent and returns it ready to store (an emptied field becomes undefined). */
async function clean(ctx: MutationCtx, access: Access, input: Infer<typeof fields>) {
    validateRequired(input, ["title"]);
    const text = { title: input.title.trim(), description: input.description?.trim() || undefined, permitReference: input.permitReference?.trim() || undefined };
    validateMaxLength(text.title, "nome do sorteio", 120);
    validateMaxLength(text.description ?? "", "descrição", 2000);
    validateMaxLength(text.permitReference ?? "", "referência da autorização", 120);
    validateMaxLength(input.externalImage ?? "", "imagem", 2000);
    const problem = fieldsProblem(input);
    if (problem) throw new ConvexError(problem);
    const drawDate = input.drawDate?.trim() || undefined;
    if (drawDate && (drawDate.length > 40 || Number.isNaN(parseEventDate(drawDate)))) throw new ConvexError("A data do sorteio não é válida.");
    if (input.clubId && !(await ctx.db.get(input.clubId))) throw new ConvexError("Esse clube já não existe. Escolha outro.");
    const event = input.eventId ? await ctx.db.get(input.eventId) : null;
    if (input.eventId && !event) throw new ConvexError("Esse evento já não existe. Escolha outro.");
    if (!inClubScope(access.clubIds, input.clubId)) throw new ConvexError("Escolha o clube do sorteio: o seu acesso está limitado aos seus clubes.");
    if (event && !inClubScope(access.clubIds, event.clubId)) throw new ConvexError("Esse evento é de outro clube. Escolha um evento do seu.");
    return {
        ...text,
        clubId: input.clubId,
        eventId: input.eventId,
        drawDate,
        ticketPrice: Math.round(input.ticketPrice * 100) / 100,
        firstNumber: input.firstNumber,
        ticketCount: input.ticketCount,
    };
}

/** Every raffle the caller may run, newest first, without reading a single ticket. */
export const list = query({
    args: {},
    handler: async (ctx) => {
        const access = await getAccess(ctx, "raffles");
        if (!access) return [];
        const all = await ctx.db.query("raffles").order("desc").take(200);
        return await Promise.all(all.filter((r) => inClubScope(access.clubIds, r.clubId)).map(async (r) => ({
            _id: r._id,
            title: r.title,
            status: r.status,
            drawDate: r.drawDate,
            ticketPrice: r.ticketPrice,
            ticketCount: r.ticketCount,
            prizeCount: r.prizes.length,
            drawnCount: r.prizes.filter(isDrawn).length,
            imageUrl: await imageOf(ctx, r),
            ...(await countersOf(ctx, r)),
        })));
    },
});

/** One raffle for the workspace, with who to call for each prize. */
export const get = query({
    args: { id: v.id("raffles") },
    handler: async (ctx, args) => {
        const raffle = await readableRaffle(ctx, args.id);
        if (!raffle) return null;
        const club = raffle.clubId ? await ctx.db.get(raffle.clubId) : null;
        const winners = await Promise.all(raffle.prizes.filter(isDrawn).map(async (p) => {
            const ticket = await ticketAt(ctx, raffle._id, p.winningNumber!);
            return { prizeId: p.id, buyerName: ticket?.buyerName, buyerPhone: ticket?.buyerPhone, seller: ticket?.seller, paid: ticket?.paid ?? false };
        }));
        return {
            ...raffle,
            ...(await countersOf(ctx, raffle)),
            imageUrl: await imageOf(ctx, raffle),
            clubName: club?.name,
            salesProblem: salesProblem(raffle),
            winners,
        };
    },
});

const FORM_EVENTS = 60;

/** Clubs and coming events for the form, already cut to what the caller may use. */
export const formOptions = query({
    args: {},
    handler: async (ctx) => {
        const access = await getAccess(ctx, "raffles");
        if (!access) return null;
        const seesDrafts = canUse(access.user, "events");
        const [clubs, events] = await Promise.all([
            ctx.db.query("clubs").withIndex("by_order").take(200),
            access.clubIds === undefined ? ctx.db.query("events").withIndex("by_date").order("desc").take(FORM_EVENTS) : eventsOfClubs(ctx, access.clubIds),
        ]);
        return {
            mustPickClub: access.clubIds !== undefined,
            clubs: clubs.filter((c) => inClubScope(access.clubIds, c._id)).map((c) => ({ _id: c._id, name: c.name })),
            // Whoever has no access to events only sees what the site already shows
            events: events.filter((e) => seesDrafts || e.status === "published").slice(0, FORM_EVENTS).map((e) => ({ _id: e._id, title: e.title, date: e.date })),
        };
    },
});

export const create = mutation({
    args: { slug: v.string(), fields },
    handler: async (ctx, args): Promise<Id<"raffles">> => {
        const access = await requireArea(ctx, "raffles");
        if (!/^[a-z0-9-]{1,140}$/.test(args.slug)) throw new ConvexError("O endereço da página não é válido. Mude o nome do sorteio.");
        const data = await clean(ctx, access, args.fields);
        const merged = mergePrizes([], args.fields.prizes);
        if (merged.error !== undefined) throw new ConvexError(merged.error);
        const externalImage = args.fields.externalImage || undefined;
        await retainUrl(ctx, externalImage);
        const now = Date.now();
        const id = await ctx.db.insert("raffles", {
            ...data,
            externalImage,
            slug: await uniqueSlug(ctx, "raffles", args.slug),
            prizes: merged.prizes,
            soldCount: 0,
            paidCount: 0,
            status: "draft",
            createdAt: now,
            updatedAt: now,
        });
        await logRaffle(ctx, access, "create", `Sorteio criado: ${data.title} (${data.ticketCount} números)`);
        return id;
    },
});

/** Saves the form. The slug never changes: it is printed on the tickets as a QR code. */
export const update = mutation({
    args: { id: v.id("raffles"), fields },
    handler: async (ctx, args) => {
        const { access, raffle } = await requireRaffle(ctx, args.id);
        const data = await clean(ctx, access, args.fields);
        const { paidCount } = await countersOf(ctx, raffle);
        const problem = tariffProblem(raffle, data, { ...(await soldSpan(ctx, raffle._id)), paidCount });
        if (problem) throw new ConvexError(problem);
        const merged = mergePrizes(raffle.prizes, args.fields.prizes);
        if (merged.error !== undefined) throw new ConvexError(merged.error);
        const image: Record<string, unknown> = {};
        if (args.fields.externalImage !== undefined) image.externalImage = args.fields.externalImage;
        await reconcileImageUpdate(ctx, raffle, image, "image", "externalImage");
        // Taking out the only prize left to draw finishes the raffle
        const finished = raffle.status === "open" && hasDraws(raffle) && merged.prizes.every(isDrawn);
        await ctx.db.patch(raffle._id, { ...data, ...image, prizes: merged.prizes, ...(finished ? { status: "drawn" as const } : {}), updatedAt: Date.now() });
        await logRaffle(ctx, access, "update", `Sorteio alterado: ${data.title}`);
    },
});

const STATUS_LOG = { open: "Vendas abertas", draft: "Voltou a rascunho", cancelled: "Sorteio anulado" } as const;

export const setStatus = mutation({
    args: { id: v.id("raffles"), status: v.union(v.literal("draft"), v.literal("open"), v.literal("cancelled")) },
    handler: async (ctx, args) => {
        const { access, raffle } = await requireRaffle(ctx, args.id);
        if (raffle.status === args.status) return;
        const { soldCount } = await countersOf(ctx, raffle);
        const problem = statusProblem({ ...raffle, soldCount }, args.status);
        if (problem) throw new ConvexError(problem);
        await ctx.db.patch(raffle._id, { status: args.status, updatedAt: Date.now() });
        await logRaffle(ctx, access, "update", `${STATUS_LOG[args.status]}: ${raffle.title}`);
    },
});

/** Deletes the raffle and its tickets. With sales it asks to be told twice; with results it also needs a reason, and the log keeps the winners. */
export const remove = mutation({
    args: { id: v.id("raffles"), discardTickets: v.optional(v.boolean()), reason: v.optional(v.string()) },
    handler: async (ctx, args) => {
        const { access, raffle } = await requireRaffle(ctx, args.id);
        const tickets = await allTickets(ctx, raffle._id);
        if ((tickets.length > 0 || hasDraws(raffle)) && !args.discardTickets) {
            throw new ConvexError(`Este sorteio tem ${tickets.length} números vendidos. Confirme que quer apagar também as vendas e os resultados.`);
        }
        const problem = removalProblem(raffle.prizes, args.reason);
        if (problem) throw new ConvexError(problem);
        for (const ticket of tickets) await ctx.db.delete(ticket._id);
        await cleanupStorageOnDelete(ctx, raffle, ["image"], ["externalImage"]);
        await ctx.db.delete(raffle._id);
        const won = [...wonNumbers(raffle.prizes)];
        await logRaffle(ctx, access, "delete", `Sorteio apagado: ${raffle.title} (${tickets.length} números vendidos${won.length ? `; saíram ${formatNumbers(won)}` : ""})${won.length ? `. Motivo: ${withoutPhones(validReason(args.reason)!)}` : ""}`);
    },
});

/** The public page and the big screen. Numbers and prizes only: no name, phone or seller, ever. */
export const publicBySlug = query({
    args: { slug: v.string() },
    handler: async (ctx, args) => {
        const raffle = await ctx.db.query("raffles").withIndex("by_slug", (q) => q.eq("slug", args.slug)).first();
        if (!raffle || (raffle.status !== "open" && raffle.status !== "drawn")) return null;
        const club = raffle.clubId ? await ctx.db.get(raffle.clubId) : null;
        const event = raffle.eventId ? await ctx.db.get(raffle.eventId) : null;
        const { soldCount } = await countersOf(ctx, raffle);
        return {
            title: raffle.title,
            slug: raffle.slug,
            description: raffle.description,
            imageUrl: await imageOf(ctx, raffle),
            ticketPrice: raffle.ticketPrice,
            firstNumber: raffle.firstNumber,
            ticketCount: raffle.ticketCount,
            soldCount,
            drawDate: raffle.drawDate,
            permitReference: raffle.permitReference,
            status: raffle.status as "open" | "drawn",
            prizes: raffle.prizes.map((p) => ({
                id: p.id,
                name: p.name,
                winningNumber: p.winningNumber,
                drawnAt: p.drawnAt,
                poolSize: p.poolSize,
                // The reason may name somebody: only the numbers set aside are public
                setAside: (p.redraws ?? []).map((r) => r.number),
            })),
            clubName: club?.published ? club.name : undefined,
            event: event?.status === "published" ? { title: event.title, slug: event.slug } : undefined,
        };
    },
});

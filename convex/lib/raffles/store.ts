import { ConvexError } from 'convex/values';
import type { MutationCtx, QueryCtx } from '../../_generated/server';
import type { Doc, Id } from '../../_generated/dataModel';
import { assertClubScope, getAccess, requireArea, type Access } from '../auth';
import { inClubScope } from '../permissions';

/** Database helpers shared by the raffle modules. */

export type Raffle = Doc<'raffles'>;
export type Ticket = Doc<'raffleTickets'>;

/** First line of every raffle mutation: the caller may run this raffle. */
export async function requireRaffle(ctx: MutationCtx, id: Id<'raffles'>): Promise<{ access: Access; raffle: Raffle }> {
    const access = await requireArea(ctx, 'raffles');
    const raffle = await ctx.db.get(id);
    if (!raffle) throw new ConvexError('Este sorteio já não existe. Atualize a página.');
    assertClubScope(access, raffle.clubId);
    return { access, raffle };
}

/** The same check for queries: null instead of an error. */
export async function readableRaffle(ctx: QueryCtx, id: Id<'raffles'>): Promise<Raffle | null> {
    const access = await getAccess(ctx, 'raffles');
    if (!access) return null;
    const raffle = await ctx.db.get(id);
    return raffle && inClubScope(access.clubIds, raffle.clubId) ? raffle : null;
}

export async function ticketAt(ctx: QueryCtx, raffleId: Id<'raffles'>, number: number): Promise<Ticket | null> {
    return await ctx.db
        .query('raffleTickets')
        .withIndex('by_raffle_number', (q) => q.eq('raffleId', raffleId).eq('number', number))
        .first();
}

/** Every ticket sold, by number. At most MAX_TICKETS small rows: only for lists, totals and the draw. */
export async function allTickets(ctx: QueryCtx, raffleId: Id<'raffles'>): Promise<Ticket[]> {
    return await ctx.db
        .query('raffleTickets')
        .withIndex('by_raffle_number', (q) => q.eq('raffleId', raffleId))
        .collect();
}

export async function ticketsByPayment(ctx: QueryCtx, raffleId: Id<'raffles'>, paid: boolean): Promise<Ticket[]> {
    return await ctx.db
        .query('raffleTickets')
        .withIndex('by_raffle_paid', (q) => q.eq('raffleId', raffleId).eq('paid', paid))
        .collect();
}

export interface Counters {
    soldCount: number;
    paidCount: number;
}

/** The running totals; counted once for a raffle written without them (a seed, an import). */
export async function countersOf(ctx: QueryCtx, raffle: Raffle): Promise<Counters> {
    if (raffle.soldCount !== undefined && raffle.paidCount !== undefined) {
        return { soldCount: raffle.soldCount, paidCount: raffle.paidCount };
    }
    const tickets = await allTickets(ctx, raffle._id);
    return { soldCount: tickets.length, paidCount: tickets.filter((t) => t.paid).length };
}

/** Lowest and highest number sold, without reading the ones in between. */
export async function soldSpan(ctx: QueryCtx, raffleId: Id<'raffles'>): Promise<{ lowest?: number; highest?: number }> {
    const sold = () => ctx.db.query('raffleTickets').withIndex('by_raffle_number', (q) => q.eq('raffleId', raffleId));
    const [first, last] = await Promise.all([sold().order('asc').first(), sold().order('desc').first()]);
    return { lowest: first?.number, highest: last?.number };
}

/** Who is doing it, as the activity log writes it. */
export const actorOf = (access: Access) => access.user.email ?? access.user.name ?? 'Utilizador';

/** One line in the activity log. Never a buyer's name: only numbers, prizes and reasons. */
export async function logRaffle(ctx: MutationCtx, access: Access, action: 'create' | 'update' | 'delete', description: string) {
    await ctx.db.insert('activityLogs', {
        action,
        target: 'Sorteio de prémios',
        description,
        user: actorOf(access),
        timestamp: Date.now(),
    });
}

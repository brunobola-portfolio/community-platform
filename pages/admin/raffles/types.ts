import type { FunctionReturnType } from 'convex/server';
import type { api } from '../../../convex/_generated/api';

/** The raffle as the workspace receives it, with counters and winners. */
export type AdminRaffle = NonNullable<FunctionReturnType<typeof api.raffles.get>>;
export type RaffleSummary = FunctionReturnType<typeof api.raffles.list>[number];

/** "Venda feita a…" is remembered here while the workspace is open: a seller sells many in a row. */
export interface SellerMemory {
    seller: string;
    setSeller: (value: string) => void;
}

/** Small buttons keep their desktop size but grow to a thumb's width on a phone. */
export const TOUCH = 'h-11 sm:h-9';

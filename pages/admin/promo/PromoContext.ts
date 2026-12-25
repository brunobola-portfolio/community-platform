import { createContext, useContext } from 'react';
import type { Event } from '../../../types';

/** Opens the promo kit for an event; null outside the backoffice shell. */
export const PromoContext = createContext<((event: Event) => void) | null>(null);

export const usePromo = () => useContext(PromoContext);

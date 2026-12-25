import { useQuery } from 'convex/react';
import { api } from '../convex/_generated/api';
import type { PublicClub } from '../utils/clubView';

const NONE: PublicClub[] = [];

/**
 * The published clubs, empty while loading. The menu, the footer and the event
 * labels all read it, and Convex keeps a single subscription for the three.
 */
export function useClubs(): PublicClub[] {
    return useQuery(api.clubs.list) ?? NONE;
}

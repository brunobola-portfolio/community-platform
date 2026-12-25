import type { FunctionReturnType } from 'convex/server';
import type { api } from '../convex/_generated/api';
import { isEventUpcoming } from './eventTime';

/** What a club's public page derives from the events the server sent. */

export type ClubPageData = NonNullable<FunctionReturnType<typeof api.clubs.bySlug>>;
export type ClubEvent = ClubPageData['events'][number];
export type PublicClub = FunctionReturnType<typeof api.clubs.list>[number];

/** A tournament that began yesterday and is still getting results is still on. */
const LIVE_WINDOW_MS = 48 * 3600 * 1000;
const MAX_PAST = 6;

interface TimedEvent {
    date: string;
    isTournament: boolean;
    tournament: { status: string; updatedAt: number } | null;
}

function isSameDay(iso: string, now: Date): boolean {
    return new Date(iso).toDateString() === now.toDateString();
}

/** On today, or under way since an earlier day with results coming in. */
export function isLiveTournament(event: TimedEvent, now: Date = new Date()): boolean {
    if (event.tournament?.status !== 'running') return false;
    if (isSameDay(event.date, now)) return true;
    const started = new Date(event.date).getTime() <= now.getTime();
    return started && now.getTime() - event.tournament.updatedAt < LIVE_WINDOW_MS;
}

export interface ClubAgenda<E> {
    live: E[];
    /** The one to put forward: the next tournament, or the next event when none is planned. */
    next: E | null;
    /** The rest of what is coming, soonest first, without `next`. */
    upcoming: E[];
    /** Latest first. */
    past: E[];
}

/** Every event lands in exactly one place, so the page never shows one twice. */
export function clubAgenda<E extends TimedEvent>(events: E[], now: Date = new Date()): ClubAgenda<E> {
    const live = events.filter(e => isLiveTournament(e, now));
    const rest = events.filter(e => !live.includes(e));
    const isAhead = (e: E) => e.tournament?.status !== 'finished' && isEventUpcoming(e.date, now);
    const ahead = rest.filter(isAhead).sort((a, b) => a.date.localeCompare(b.date));
    const next = ahead.find(e => e.isTournament) ?? ahead[0] ?? null;
    return {
        live,
        next,
        upcoming: ahead.filter(e => e !== next),
        past: rest.filter(e => !isAhead(e)).sort((a, b) => b.date.localeCompare(a.date)).slice(0, MAX_PAST),
    };
}

/** What someone reads in the group chat before opening the club's link. */
export function clubShareText(club: { name: string; tagline?: string; schedule?: string }): string {
    return [`*${club.name}*`, club.tagline, club.schedule].filter(Boolean).join('\n');
}

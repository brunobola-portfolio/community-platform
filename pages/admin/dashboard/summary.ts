import type { Event, Registration } from '../../../types';
import { isEventUpcoming } from '../../../utils/eventTime';
import type { Tab } from '../types';
import { canOpenTab } from '../constants';

export interface UpcomingEvent {
    id: string;
    title: string;
    date: string;
    isDraft: boolean;
    isTournament: boolean;
    confirmed: number;
    pending: number;
    limit: number | null;
}

/** The next events, soonest first, with who has signed up for each. */
export function upcomingEvents(events: readonly Event[], registrations: readonly Registration[], now: Date = new Date()): UpcomingEvent[] {
    const counts = new Map<string, { confirmed: number; pending: number }>();
    for (const { eventId, status } of registrations) {
        if (status !== 'confirmed' && status !== 'pending') continue;
        const entry = counts.get(eventId) ?? { confirmed: 0, pending: 0 };
        entry[status] += 1;
        counts.set(eventId, entry);
    }
    return events
        .filter(event => isEventUpcoming(event.date, now))
        .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
        .map(event => ({
            id: event.id,
            title: event.title,
            date: event.date,
            isDraft: event.status === 'draft',
            isTournament: event.isTournament ?? false,
            confirmed: counts.get(event.id)?.confirmed ?? 0,
            pending: counts.get(event.id)?.pending ?? 0,
            limit: event.maxParticipants || null,
        }));
}

/** A shortcut opens a tab, or straight away the form that creates a record there. */
export interface Shortcut {
    tab: Tab;
    label: string;
    create?: string;
}

/** By how often the board needs them; each person gets the first ones they can use. */
const SHORTCUTS: readonly Shortcut[] = [
    { tab: 'events', label: 'Novo evento', create: 'event' },
    { tab: 'news', label: 'Nova notícia', create: 'post' },
    { tab: 'registrations', label: 'Ver inscrições' },
    { tab: 'tournaments', label: 'Lançar resultados' },
    { tab: 'member-quotas', label: 'Sócios e quotas' },
    { tab: 'notifications', label: 'Avisar os sócios', create: 'notification' },
    { tab: 'gallery', label: 'Fotografias' },
    { tab: 'raffles', label: 'Sorteios' },
    { tab: 'sponsors', label: 'Parceiros' },
    { tab: 'homepage', label: 'Página inicial' },
    { tab: 'clubs', label: 'Clubes' },
];

export const shortcutsFor = (areas: readonly string[], max = 6): Shortcut[] =>
    SHORTCUTS.filter(shortcut => canOpenTab(shortcut.tab, areas)).slice(0, max);

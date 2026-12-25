import { describe, expect, it } from 'vitest';
import { areasFor, STAFF_PROFILES } from '../convex/lib/permissions';
import { canOpenTab } from '../pages/admin/constants';
import { shortcutsFor, upcomingEvents } from '../pages/admin/dashboard/summary';
import type { Event, Registration } from '../types';

const NOW = new Date('2026-07-10T12:00:00');
const event = (id: string, date: string, extra: Partial<Event> = {}) => ({ id, title: id, date, status: 'published', ...extra }) as Event;
const registration = (eventId: string, status: Registration['status']) => ({ id: `${eventId}-${status}`, eventId, status }) as Registration;

describe('upcomingEvents', () => {
    it('keeps only what is still to come, soonest first', () => {
        const events = [event('far', '2026-09-01T21:00'), event('past', '2026-07-01T21:00'), event('soon', '2026-07-12T21:00')];
        expect(upcomingEvents(events, [], NOW).map(e => e.id)).toEqual(['soon', 'far']);
    });

    it('counts confirmed and pending sign-ups, never the cancelled ones', () => {
        const registrations = [registration('a', 'confirmed'), registration('a', 'confirmed'), registration('a', 'pending'), registration('a', 'cancelled'), registration('b', 'confirmed')];
        const [row] = upcomingEvents([event('a', '2026-07-12T21:00', { maxParticipants: 16 })], registrations, NOW);
        expect(row).toMatchObject({ confirmed: 2, pending: 1, limit: 16 });
    });

    it('reads a limit of 0 as no limit', () => {
        expect(upcomingEvents([event('a', '2026-07-12T21:00', { maxParticipants: 0 })], [], NOW)[0].limit).toBeNull();
    });
});

describe('shortcutsFor', () => {
    it('gives every profile something to do, and only where it may go', () => {
        for (const profile of STAFF_PROFILES) {
            const areas = areasFor({ role: 'staff', profile });
            const shortcuts = shortcutsFor(areas);
            expect(shortcuts.length, profile).toBeGreaterThanOrEqual(3);
            expect(shortcuts.every(s => canOpenTab(s.tab, areas)), profile).toBe(true);
        }
    });

    it('offers nothing to someone without areas', () => {
        expect(shortcutsFor([])).toEqual([]);
    });
});

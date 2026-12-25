import { describe, expect, it } from 'vitest';
import { clubAgenda, clubShareText, isLiveTournament } from '../utils/clubView';
import { cleanClubInput } from '../convex/lib/clubs/input';

const NOW = new Date('2026-06-13T16:00:00');
const event = (id: string, date: string, tournament: { status: string; updatedAt: number } | null = null, isTournament = true) => ({ id, date, isTournament, tournament });
const minutesAgo = (n: number) => NOW.getTime() - n * 60_000;

describe('club agenda', () => {
  it('puts forward a tournament under way today, whatever its hour', () => {
    expect(isLiveTournament(event('a', '2026-06-13T21:00:00', { status: 'running', updatedAt: 0 }), NOW)).toBe(true);
    expect(isLiveTournament(event('a', '2026-06-13T09:00:00', { status: 'finished', updatedAt: 0 }), NOW)).toBe(false);
  });

  it('keeps a two-day tournament on while results come in, and drops one nobody closed', () => {
    expect(isLiveTournament(event('a', '2026-06-12T21:00:00', { status: 'running', updatedAt: minutesAgo(30) }), NOW)).toBe(true);
    expect(isLiveTournament(event('a', '2026-05-01T21:00:00', { status: 'running', updatedAt: minutesAgo(60 * 24 * 40) }), NOW)).toBe(false);
  });

  it('does not call tomorrow’s draw live', () => {
    expect(isLiveTournament(event('a', '2026-06-14T09:00:00', { status: 'running', updatedAt: minutesAgo(5) }), NOW)).toBe(false);
  });

  it('prefers the next tournament to an earlier ordinary event, and repeats nothing', () => {
    const agenda = clubAgenda([
      event('later', '2026-08-01T10:00:00'),
      event('cup', '2026-07-01T10:00:00'),
      event('dinner', '2026-06-20T20:00:00', null, false),
      event('live', '2026-06-13T14:00:00', { status: 'running', updatedAt: minutesAgo(1) }),
      event('old', '2026-05-01T10:00:00', { status: 'finished', updatedAt: 0 }),
    ], NOW);
    expect(agenda.live.map(e => e.id)).toEqual(['live']);
    expect(agenda.next?.id).toBe('cup');
    expect(agenda.upcoming.map(e => e.id)).toEqual(['dinner', 'later']);
    expect(agenda.past.map(e => e.id)).toEqual(['old']);
  });

  it('falls back to the next event of a club without tournaments', () => {
    const agenda = clubAgenda([event('play', '2026-07-01T21:00:00', null, false)], NOW);
    expect(agenda.next?.id).toBe('play');
    expect(agenda.upcoming).toEqual([]);
  });

  it('shares only the lines the club filled in', () => {
    expect(clubShareText({ name: 'Petanca', schedule: 'Sábados, 15:00' })).toBe('*Petanca*\nSábados, 15:00');
  });
});

describe('club form input', () => {
  it('clears an emptied field and leaves an absent one alone', () => {
    const patch = cleanClubInput({ tagline: '  ', schedule: ' Sábados ' });
    expect('tagline' in patch && patch.tagline === undefined).toBe(true);
    expect(patch.schedule).toBe('Sábados');
    expect('venue' in patch).toBe(false);
  });

  it('treats the leftovers of the visual editor as an empty text', () => {
    expect(cleanClubInput({ rules: '<p><br></p>' }).rules).toBeUndefined();
    expect(cleanClubInput({ rules: '<p>Até 13</p>' }).rules).toContain('Até 13');
  });

  it('refuses a name without letters and contacts nobody could use', () => {
    expect(() => cleanClubInput({ name: '   ' })).toThrow(/nome/);
    expect(() => cleanClubInput({ contactEmail: 'petanca@' })).toThrow(/email/);
    expect(() => cleanClubInput({ contactPhone: 'liguem ao Zé' })).toThrow(/telefone/);
    expect(cleanClubInput({ contactPhone: '+351 212 345 678' }).contactPhone).toBe('+351 212 345 678');
  });

  it('goes back to the usual ranking points with an empty list', () => {
    const patch = cleanClubInput({ rankingPoints: [], rankingParticipation: 3 });
    expect(patch.rankingPoints).toBeUndefined();
    expect(patch.rankingParticipation).toBeUndefined();
    expect(cleanClubInput({ rankingPoints: [5, 3], rankingParticipation: 0 })).toMatchObject({ rankingPoints: [5, 3], rankingParticipation: 0 });
  });
});

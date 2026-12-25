import { describe, expect, it } from 'vitest';
import { hiddenReason, selectSeason } from '../convex/lib/clubs/season';

const shown = { eventPublished: true, publicResults: true, showPlayers: true };
const finished = [
  { id: 'open', date: '2026-03-01T10:00', ...shown },
  { id: 'no-names', date: '2026-04-01T10:00', ...shown, showPlayers: false },
  { id: 'no-results', date: '2026-05-01T10:00', ...shown, publicResults: false },
  { id: 'draft', date: '2026-06-01T10:00', ...shown, eventPublished: false },
  { id: 'hidden-year', date: '2025-06-01T10:00', ...shown, showPlayers: false },
];
const ids = (selection: { tournaments: { id: string }[] } | null) => selection?.tournaments.map(t => t.id);

describe('who enters the public season table', () => {
  it('leaves out every tournament whose board hid the results or the players', () => {
    expect(ids(selectSeason(finished, 'public'))).toEqual(['open']);
  });

  it('does not reveal a year in which everything is hidden, even when asked for it', () => {
    expect(selectSeason(finished, 'public')?.seasons).toEqual([2026]);
    expect(selectSeason(finished, 'public', 2025)?.season).toBe(2026);
  });

  it('has no public table at all when no tournament shows its players', () => {
    expect(selectSeason(finished.filter(t => !t.showPlayers), 'public')).toBeNull();
  });

  it('gives the board the full table and counts what the public misses, by reason', () => {
    const board = selectSeason(finished, 'board');
    expect(ids(board)).toEqual(['open', 'no-names', 'no-results', 'draft']);
    expect(board?.leftOut).toEqual({ draftEvent: 1, hiddenResults: 1, hiddenPlayers: 1 });
    expect(ids(selectSeason(finished, 'board', 2025))).toEqual(['hidden-year']);
  });

  it('gives one reason per tournament, the one to fix first', () => {
    expect(hiddenReason({ eventPublished: false, publicResults: false, showPlayers: false })).toBe('draftEvent');
    expect(hiddenReason({ eventPublished: true, publicResults: false, showPlayers: false })).toBe('hiddenResults');
    expect(hiddenReason(shown)).toBeNull();
  });
});

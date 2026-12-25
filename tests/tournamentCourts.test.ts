import { describe, expect, it } from 'vitest';
import { callAll, callMatch, clockOf, freeCourts, nextUp, readyMatches, releaseMatch, suggestCalls } from '../convex/lib/tournament/courts';
import { isPending, type MatchState } from '../convex/lib/tournament/model';
import { drawn, ordered, playAll, rulesOf, seeded, win } from './support/tournamentSim';

describe('courts as they become free', () => {
  const start = () => ordered('petanca', 8, { tables: 3 });

  it('fills the free courts, never with a team that is playing', () => {
    const state = start();
    expect(state.matches.every((m) => m.table === undefined)).toBe(true);
    expect(callAll(state, 1000)).toBe(3);
    expect(freeCourts(state.matches, 3)).toEqual([]);
    const busy = new Set(state.matches.filter((m) => m.startedAt).flatMap((m) => [m.teamA, m.teamB]));
    expect(readyMatches(state.matches).some((m) => busy.has(m.teamA) || busy.has(m.teamB))).toBe(false);
    expect(callAll(state, 2000)).toBe(0);
    const playing = state.matches.filter((m) => m.startedAt);
    win(state, playing[1]);
    expect(freeCourts(state.matches, 3)).toEqual([playing[1].table]);
    // The match left over from round 1 comes before any of round 2
    expect(suggestCalls(state.matches, 3)).toEqual([{ matchId: state.matches.find((m) => m.round === 1 && isPending(m) && !m.startedAt)?._id, table: playing[1].table }]);
  });

  it('tells each team to get ready for one match only', () => {
    const state = start();
    const next = nextUp(state.matches, 20);
    const teams = next.flatMap((m) => [m.teamA, m.teamB]);
    expect(new Set(teams).size).toBe(teams.length);
    expect(nextUp(state.matches, 20, new Set([next[0]._id])).map((m) => m._id)).not.toContain(next[0]._id);
    expect(nextUp(state.matches, 1)).toHaveLength(1);
  });

  it('refuses a busy team, a busy court and a court that does not exist', () => {
    const state = start();
    const [first, second] = state.matches.filter((m) => m.round === 1);
    callMatch(state, first._id, 1, 2);
    const again = state.matches.find((m) => m.round === 2 && (m.teamA === first.teamA || m.teamB === first.teamA)) as MatchState;
    expect(() => callMatch(state, again._id, 1)).toThrow(/ainda está a jogar/);
    expect(() => callMatch(state, second._id, 1, 2)).toThrow(/ocupado/);
    expect(() => callMatch(state, second._id, 1, 4)).toThrow(/Só há 3 disponíveis/);
    releaseMatch(state, first._id);
    expect(first).toMatchObject({ startedAt: undefined, table: undefined });
    expect(callMatch(state, second._id, 1, 2)).toBe(2);
  });

  it('plays a whole day on two courts without ever using a team twice', () => {
    for (const preset of ['petanca', 'petanca-suico', 'petanca-grupos', 'petanca-eliminatoria']) {
      const random = seeded(77);
      const state = drawn(rulesOf(preset, { tables: 2 }), 13, random);
      playAll(state, random, { onStep: (s) => {
        callAll(s, 1);
        const teams = s.matches.filter((m) => m.startedAt !== undefined && m.status === 'scheduled').flatMap((m) => [m.teamA, m.teamB]);
        expect(new Set(teams).size).toBe(teams.length);
        expect(teams.length).toBeLessThanOrEqual(4);
      } });
    }
  });

  it('counts down with a limit and up without one', () => {
    expect(clockOf(0, 60_000, 45)).toEqual({ ms: 44 * 60_000, over: false, limited: true });
    expect(clockOf(0, 46 * 60_000, 45)).toEqual({ ms: 60_000, over: true, limited: true });
    expect(clockOf(0, 5000, undefined)).toEqual({ ms: 5000, over: false, limited: false });
  });
});

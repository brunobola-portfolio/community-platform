import { describe, expect, it } from 'vitest';
import { callAll, callMatch, clockOf, freeCourts, readyMatches, releaseMatch, nextUp, suggestCalls } from '../convex/lib/tournament/courts';
import { drawConsolation, drawFinalIfReady, drawKnockoutRound, drawNextRound, startKnockout, undoLastDraw } from '../convex/lib/tournament/draw';
import { clearResult, recordResult, setVoid, setWithdrawn } from '../convex/lib/tournament/engine';
import { isPending, type MatchState, type TournamentState } from '../convex/lib/tournament/model';
import { maximumMatching } from '../convex/lib/tournament/matching';
import { pairKey, swissRound } from '../convex/lib/tournament/pairing';
import { phaseOf } from '../convex/lib/tournament/phase';
import { finalPlacings } from '../convex/lib/tournament/placings';
import { tournamentTables } from '../convex/lib/tournament/tables';
import { drawn, names, playAll, rulesOf, seeded } from './support/tournamentSim';

const find = (state: TournamentState, stage: string, round: number, slot: number, thirdPlace = false) =>
  state.matches.find((m) => m.stage === stage && m.round === round && m.slot === slot && Boolean(m.thirdPlace) === thirdPlace) as MatchState;
/** The given team wins its match; every other one is won by side A. */
const win = (state: TournamentState, m: MatchState, winner = m.teamA, low = 5) => {
  const high = m.stage === 'league' || m.stage === 'group' ? state.rules.scoring.targetScore : state.rules.scoring.targetScoreKnockout;
  return recordResult(state, m._id, winner === m.teamA ? { scoreA: high ?? 3, scoreB: low } : { scoreA: low, scoreB: high ?? 3 });
};
const ordered = (preset: string, n: number, extra = {}) => drawn(rulesOf(preset, extra), n, seeded(1), { random: false });

describe('pools with a decider', () => {
  it('fills the next matches from the results: winners, losers, then the decider', () => {
    const state = ordered('petanca-grupos', 4);
    const [m1, m2] = [find(state, 'group', 1, 0), find(state, 'group', 1, 1)];
    expect([m1.teamA, m1.teamB, m2.teamA, m2.teamB]).toEqual(['A', 'D', 'B', 'C']);
    win(state, m1, 'A'); win(state, m2, 'B');
    const [winners, losers] = [find(state, 'group', 2, 0), find(state, 'group', 2, 1)];
    expect([winners.teamA, winners.teamB, losers.teamA, losers.teamB]).toEqual(['A', 'B', 'D', 'C']);
    win(state, winners, 'B'); win(state, losers, 'C');
    const decider = find(state, 'group', 3, 0);
    expect([decider.teamA, decider.teamB]).toEqual(['A', 'C']);
    win(state, decider, 'C');
    expect(tournamentTables(state.rules, state.teams, state.matches)[0].rows.map((r) => [r.teamId, r.rank])).toEqual([['B', 1], ['C', 2], ['A', 3], ['D', 4]]);
    expect(phaseOf(state).draws).toEqual([{ kind: 'knockout', label: 'fase final' }]);
  });

  it('a pool of three: the first waits, and the loser of the others goes straight to the decider', () => {
    const state = ordered('petanca-grupos', 3);
    expect(state.matches.filter(isPending)).toHaveLength(3);
    win(state, find(state, 'group', 1, 1), 'C');
    expect(find(state, 'group', 2, 0)).toMatchObject({ teamA: 'A', teamB: 'C', status: 'scheduled' });
    expect(find(state, 'group', 2, 1)).toMatchObject({ teamB: 'B', winner: 'B', status: 'bye' });
    win(state, find(state, 'group', 2, 0), 'A');
    expect(find(state, 'group', 3, 0)).toMatchObject({ teamA: 'C', teamB: 'B' });
  });

  it('refuses a correction once the next match has a result, and accepts it after that one is taken back', () => {
    const state = ordered('petanca-grupos', 4);
    const m1 = find(state, 'group', 1, 0);
    win(state, m1, 'A'); win(state, find(state, 'group', 1, 1), 'B'); win(state, find(state, 'group', 2, 0), 'A');
    expect(() => win(state, m1, 'D')).toThrow(/jogo seguinte do grupo/);
    // Same winner, other score: nothing after it changes
    expect(() => win(state, m1, 'A', 11)).not.toThrow();
    clearResult(state, find(state, 'group', 2, 0)._id);
    win(state, m1, 'D');
    expect(find(state, 'group', 2, 0).teamA).toBe('D');
    expect(find(state, 'group', 2, 1).teamA).toBe('A');
  });

  it('a team that leaves lets the others through, and coming back undoes it', () => {
    const state = ordered('petanca-grupos', 4);
    setWithdrawn(state, 'A', true);
    expect(find(state, 'group', 1, 0)).toMatchObject({ status: 'void', winner: 'D' });
    expect(find(state, 'group', 2, 0).teamA).toBe('D');
    win(state, find(state, 'group', 1, 1), 'B');
    // The losers' match has A in it: C goes through to the decider without playing
    expect(find(state, 'group', 2, 1)).toMatchObject({ status: 'void', winner: 'C' });
    setWithdrawn(state, 'A', false);
    expect(find(state, 'group', 1, 0)).toMatchObject({ status: 'scheduled', winner: undefined });
    expect(find(state, 'group', 2, 0)).toMatchObject({ teamA: undefined, teamB: 'B' });
    expect(find(state, 'group', 3, 0).teamB).toBeUndefined();
    expect(() => setVoid(state, find(state, 'group', 1, 0)._id, true)).toThrow(/barragem/);
  });

  it('five teams cannot be split', () => {
    expect(() => ordered('petanca-grupos', 5)).toThrow(/5 equipas/);
  });
});

describe('Swiss rounds', () => {
  it('waits for the round to end, then pairs similar results without repeating', () => {
    const state = ordered('petanca-suico', 9);
    const first = state.matches.filter((m) => m.round === 1);
    expect(first.filter((m) => m.status === 'bye')).toHaveLength(1);
    expect(() => drawNextRound(state, seeded(2))).toThrow(/faltam 4 jogos/);
    for (const m of first.filter(isPending)) win(state, m);
    expect(drawNextRound(state, seeded(2))).toBe(2);
    const second = state.matches.filter((m) => m.round === 2 && m.status !== 'bye');
    const winners = new Set(first.map((m) => m.winner ?? (m.scoreA === 13 ? m.teamA : m.teamB)));
    // Five teams with a win: two matches among them, and one plays down
    expect(second.filter((m) => winners.has(m.teamA) && winners.has(m.teamB))).toHaveLength(2);
    expect(undoLastDraw(state)).toBe('2.ª jornada');
    expect(state.matches.some((m) => m.round === 2)).toBe(false);
    expect(() => undoLastDraw(state)).toThrow(/Refazer sorteio/);
  });

  it('finds the only way out when the obvious pairs would force a repeat', () => {
    // C and D have met: pairing A with B would leave them to meet again
    const met = new Map([[pairKey('C', 'D'), 1]]);
    const { pairs } = swissRound(['A', 'B', 'C', 'D'], { met, byes: new Map() });
    expect(pairs.map((p) => pairKey(p.a, p.b)).sort()).toEqual(['A|C', 'B|D']);
  });

  it('repeats as few matches as possible when everyone has met', () => {
    const met = new Map(names(4).flatMap((a, i) => names(4).slice(i + 1).map((b): [string, number] => [pairKey(a, b), 1])));
    met.set(pairKey('A', 'B'), 2);
    const { pairs } = swissRound(names(4), { met, byes: new Map() });
    expect(pairs.map((p) => pairKey(p.a, p.b))).not.toContain('A|B');
  });

  it('the exempt round goes round before anyone gets a second one', () => {
    for (let n = 3; n <= 15; n += 2) {
      const history = { met: new Map<string, number>(), byes: new Map<string, number>() };
      for (let r = 0; r < n; r++) {
        const { pairs, bye } = swissRound(names(n), history);
        expect(history.byes.has(bye as string)).toBe(false);
        history.byes.set(bye as string, 1);
        for (const p of pairs) history.met.set(pairKey(p.a, p.b), (history.met.get(pairKey(p.a, p.b)) ?? 0) + 1);
      }
      expect(history.byes.size).toBe(n);
    }
  });

  it('matching is as large as the graph allows', () => {
    const graph = (n: number, edges: [number, number][]) => {
      const adjacent = Array.from({ length: n }, () => Array<boolean>(n).fill(false));
      for (const [a, b] of edges) { adjacent[a][b] = true; adjacent[b][a] = true; }
      return adjacent;
    };
    const size = (mates: number[]) => mates.filter((m) => m >= 0).length / 2;
    // Two triangles joined by a bridge: greedy finds 2, the best is 3
    expect(size(maximumMatching(graph(6, [[0, 1], [1, 2], [2, 0], [2, 3], [3, 4], [4, 5], [5, 3]])))).toBe(3);
    const random = seeded(99);
    for (let i = 0; i < 300; i++) {
      const n = 4 + Math.floor(random() * 5);
      const edges: [number, number][] = [];
      for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) if (random() < 0.35) edges.push([a, b]);
      const adjacent = graph(n, edges);
      const mates = maximumMatching(adjacent);
      mates.forEach((mate, v) => { if (mate >= 0) { expect(mates[mate]).toBe(v); expect(adjacent[v][mate]).toBe(true); } });
      const best = (left: number[]): number => {
        if (left.length < 2) return 0;
        const [v, ...rest] = left;
        return Math.max(best(rest), ...rest.filter((u) => adjacent[v][u]).map((u) => 1 + best(rest.filter((x) => x !== u))));
      };
      expect(size(mates)).toBe(best(Array.from({ length: n }, (_, v) => v)));
    }
  });
});

describe('a round for everyone when a team leaves', () => {
  it('the opponent wins the round like an exempt team, and it can be undone', () => {
    const state = ordered('petanca', 6);
    const match = state.matches.find((m) => m.round === 1 && (m.teamA === 'B' || m.teamB === 'B')) as MatchState;
    const other = match.teamA === 'B' ? match.teamB : match.teamA;
    setWithdrawn(state, 'B', true);
    expect(match).toMatchObject({ status: 'void', winner: other });
    const [{ rows }] = tournamentTables(state.rules, state.teams, state.matches);
    expect(rows.find((r) => r.teamId === other)).toMatchObject({ won: 1, scored: 13, conceded: 7 });
    expect(rows[rows.length - 1].teamId).toBe('B');
    setWithdrawn(state, other as string, true);
    expect(match).toMatchObject({ status: 'void', winner: undefined, scoreA: undefined });
    setWithdrawn(state, 'B', false);
    expect(match).toMatchObject({ status: 'void', winner: 'B' });
    setWithdrawn(state, other as string, false);
    expect(match).toMatchObject({ status: 'scheduled', winner: undefined, scoreA: undefined });
  });
});

describe('a new draw every knockout round', () => {
  const quarters = () => {
    const state = ordered('petanca-eliminatoria', 8, { redraw: true, consolation: false });
    for (const m of [...state.matches]) win(state, m);
    return state;
  };

  it('draws the winners, and the final appears by itself with the 3rd place match', () => {
    const state = quarters();
    expect(phaseOf(state).draws).toEqual([{ kind: 'knockoutRound', round: 2, label: 'Meias-finais' }]);
    expect(drawKnockoutRound(state, seeded(3))).toBe('Meias-finais');
    for (const m of state.matches.filter((x) => x.round === 2)) { win(state, m); drawFinalIfReady(state, seeded(4)); }
    expect(state.matches.filter((m) => m.round === 3).map((m) => Boolean(m.thirdPlace)).sort()).toEqual([false, true]);
  });

  it('a correction takes the next draw back while nobody played it, and is refused after', () => {
    const state = quarters();
    const first = find(state, 'knockout', 1, 0);
    drawKnockoutRound(state, seeded(3));
    expect(win(state, first, first.teamA, 9).undone).toBe(false);
    expect(win(state, first, first.teamB).undone).toBe(true);
    expect(state.matches.some((m) => m.round === 2)).toBe(false);
    drawKnockoutRound(state, seeded(3));
    win(state, find(state, 'knockout', 2, 0));
    expect(() => win(state, first, first.teamA)).toThrow(/ronda seguinte já foi sorteada/);
    expect(() => clearResult(state, first._id)).toThrow(/ronda seguinte/);
  });
});

describe('consolation', () => {
  it('straight knockout: those who lose their first match, exempt teams included', () => {
    const eight = ordered('petanca-eliminatoria', 8);
    for (const m of eight.matches.filter((x) => x.round === 1)) win(eight, m);
    expect(phaseOf(eight).draws).toEqual([{ kind: 'consolation', teams: 4, label: 'consolação' }]);
    expect(drawConsolation(eight, seeded(1))).toBe(4);
    const first = find(eight, 'knockout', 1, 0);
    expect(win(eight, first, first.teamB).undone).toBe(true);
    drawConsolation(eight, seeded(1));
    win(eight, find(eight, 'consolation', 1, 0));
    expect(() => win(eight, first, first.teamA)).toThrow(/consolação já tem resultados/);

    const nine = ordered('petanca-eliminatoria', 9);
    win(nine, nine.matches.find((m) => m.round === 1 && isPending(m)) as MatchState);
    expect(phaseOf(nine).draws).toEqual([]);
    for (const m of nine.matches.filter((x) => x.round === 2)) win(nine, m);
    expect(drawConsolation(nine, seeded(1))).toBeGreaterThanOrEqual(4);
  });

  it('after rounds or groups: everyone who did not go through', () => {
    const state = ordered('petanca', 11, { consolation: true });
    for (const m of state.matches.filter(isPending)) win(state, m);
    expect(startKnockout(state, seeded(1))).toMatchObject({ count: 8, consolation: 3 });
    const inFinal = new Set(state.matches.filter((m) => m.stage === 'knockout').flatMap((m) => [m.teamA, m.teamB]));
    const inSecond = state.matches.filter((m) => m.stage === 'consolation').flatMap((m) => [m.teamA, m.teamB]).filter(Boolean);
    expect(new Set(inSecond).size).toBe(3);
    expect(inSecond.some((t) => inFinal.has(t))).toBe(false);
  });

  it('never changes the places of the main bracket', () => {
    const random = seeded(8);
    const state = playAll(drawn(rulesOf('petanca-eliminatoria'), 8, random), random);
    const placings = finalPlacings({ ...state.rules, status: 'finished' }, state.teams, state.matches);
    expect(placings.map((p) => p.place)).toEqual([1, 2, 3, 4, 5, 5, 5, 5]);
    expect(finalPlacings({ ...state.rules, status: 'running' }, state.teams, state.matches)).toEqual([]);
  });
});

describe('clubs kept apart', () => {
  const clubs = ['Sul', 'sul ', 'Sul', 'Norte', 'Norte', undefined, undefined, 'Este', 'Este', 'Oeste'];
  it.each(['petanca', 'petanca-suico', 'petanca-eliminatoria'])('%s: nobody meets their own club in the first round', (preset) => {
    for (let seed = 1; seed <= 25; seed++) {
      const state = drawn(rulesOf(preset), 10, seeded(seed), { avoidSameClub: true }, clubs);
      const club = new Map(state.teams.map((t) => [t._id, t.club?.trim().toLowerCase()]));
      const clash = state.matches.filter((m) => m.round === 1 && m.teamA && m.teamB && club.get(m.teamA) && club.get(m.teamA) === club.get(m.teamB));
      expect(clash).toEqual([]);
    }
  });

  it('groups: spread over the pools, and as well as can be when one club is most of the field', () => {
    const state = drawn(rulesOf('petanca-grupos'), 8, seeded(3), { avoidSameClub: true }, ['Sul', 'Sul', 'Norte', 'Norte']);
    const groupOf = (id: string) => state.teams.find((t) => t._id === id)?.group;
    expect(groupOf('A')).not.toBe(groupOf('B'));
    expect(groupOf('C')).not.toBe(groupOf('D'));
    const crowded = drawn(rulesOf('petanca'), 6, seeded(3), { avoidSameClub: true }, ['Sul', 'Sul', 'Sul', 'Sul']);
    const sul = new Set(['A', 'B', 'C', 'D']);
    expect(crowded.matches.filter((m) => m.round === 1 && sul.has(m.teamA ?? '') && sul.has(m.teamB ?? ''))).toHaveLength(1);
  });
});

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

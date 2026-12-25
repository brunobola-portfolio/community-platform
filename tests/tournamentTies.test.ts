import { describe, expect, it } from 'vitest';
import { startKnockout } from '../convex/lib/tournament/draw';
import type { TournamentState } from '../convex/lib/tournament/model';
import { finalPlacings } from '../convex/lib/tournament/placings';
import { cutoffTies } from '../convex/lib/tournament/qualify';
import { tournamentTables } from '../convex/lib/tournament/tables';
import { certificatesFor } from '../utils/tournamentCertificates';
import { planLines } from '../utils/tournamentText';
import { podium, type ViewTeam } from '../utils/tournamentView';
import { drawn, rulesOf, seeded } from './support/tournamentSim';

/** Every match ends 13–5 for the side the caller names, or level where the game allows it. */
function playedBy(state: TournamentState, winnerOf: (a: string, b: string) => string | null): TournamentState {
  for (const m of state.matches.filter((x) => x.status === 'scheduled')) {
    const winner = winnerOf(m.teamA as string, m.teamB as string);
    Object.assign(m, { status: 'played', scoreA: winner === m.teamA || !winner ? 13 : 5, scoreB: winner === m.teamA ? 5 : 13 });
  }
  return state;
}
const tiesOf = (state: TournamentState) => cutoffTies(state.rules, tournamentTables(state.rules, state.teams, state.matches));
const inFinal = (state: TournamentState) => new Set(state.matches.filter((m) => m.stage === 'knockout').flatMap((m) => [m.teamA, m.teamB]).filter(Boolean));

/** A beats everyone, F loses to everyone, the four in between cannot be told apart. */
const level = (extra = {}) => playedBy(drawn(rulesOf('futsal', { groupCount: 1, qualifiersPerGroup: 3, ...extra }), 6, seeded(1), { random: false }), (a, b) => (a === 'A' || b === 'F' ? a : b === 'A' || a === 'F' ? b : null));

describe('a full tie across the last place that goes through', () => {
  it('names every team in it and how many places are left', () => {
    expect(tiesOf(level())).toEqual([{ group: 'A', places: 2, teams: ['B', 'C', 'D', 'E'].map((id) => ({ teamId: id, name: `Equipa ${id}` })) }]);
  });

  it('the final stage waits for the choice, and refuses a wrong one', () => {
    expect(() => startKnockout(level(), seeded(1))).toThrow(/Equipa B, Equipa C, Equipa D e Equipa E.*Escolha quem passa/);
    expect(() => startKnockout(level(), seeded(1), ['D'])).toThrow(/Escolha 2/);
    expect(() => startKnockout(level(), seeded(1), ['C', 'D', 'E'])).toThrow(/Escolha 2/);
    expect(() => startKnockout(level(), seeded(1), ['D', 'A'])).toThrow(/mudou/);
    expect(() => startKnockout(level(), seeded(1), ['D', 'D'])).toThrow(/Escolha 2/);
  });

  it('those chosen go through, the others to the consolation, and the table shows it', () => {
    const state = level({ consolation: true });
    expect(startKnockout(state, seeded(1), ['E', 'C'])).toEqual({ count: 3, consolation: 3 });
    expect(inFinal(state)).toEqual(new Set(['A', 'C', 'E']));
    const [{ rows }] = tournamentTables(state.rules, state.teams, state.matches);
    expect(rows.map((r) => r.teamId)).toEqual(['A', 'C', 'E', 'B', 'D', 'F']);
    expect(rows.map((r) => r.rank)).toEqual([1, 2, 2, 2, 2, 6]);
  });

  it('in rounds too; with nothing to decide, a choice is refused as out of date', () => {
    const rules = rulesOf('petanca', { roundCount: 3, qualifiers: 2, scoring: { ...rulesOf('petanca').scoring, tieBreaks: ['headToHead', 'diff'] } });
    // A beats B, B beats C, C beats A; D loses to all of them
    const cycle: Record<string, string> = { AB: 'A', BC: 'B', AC: 'C' };
    const state = playedBy(drawn(rules, 4, seeded(1), { random: false }), (a, b) => (a === 'D' ? b : b === 'D' ? a : cycle[[a, b].sort().join('')]));
    expect(tiesOf(state)[0]).toMatchObject({ places: 2, teams: [{ teamId: 'A' }, { teamId: 'B' }, { teamId: 'C' }] });
    startKnockout(state, seeded(1), ['B', 'C']);
    expect(inFinal(state)).toEqual(new Set(['B', 'C']));

    const clear = playedBy(drawn(rules, 4, seeded(1), { random: false }), (a, b) => (a < b ? a : b));
    expect(tiesOf(clear)).toEqual([]);
    expect(() => startKnockout(clear, seeded(1), ['B'])).toThrow(/mudou/);
  });
});

describe('the same places on every screen', () => {
  const teams = ['A', 'B', 'C', 'D'].map((id): ViewTeam => ({ _id: id, code: id, name: `Equipa ${id}`, players: [] }));
  const league = (winnerOf: (a: string, b: string) => string | null) => {
    const state = playedBy(drawn(rulesOf('futsal', { format: 'league' }), 4, seeded(1), { random: false }), winnerOf);
    return { teams, matches: state.matches, tournament: { ...state.rules, status: 'finished' as const, scoreLabel: 'Golos', teamSize: 1 } };
  };
  const placesOf = (ctx: ReturnType<typeof league>) => podium(ctx.tournament, ctx.teams, ctx.matches).map((p) => [p.team._id, p.place]);

  it('two champions share the first place, and there is no second', () => {
    const ctx = league((a, b) => (`${a}${b}` === 'AB' || `${a}${b}` === 'BA' ? null : a < b ? a : b));
    expect(placesOf(ctx)).toEqual([['A', 1], ['B', 1], ['C', 3]]);
    expect(certificatesFor(ctx, { kind: 'podium', per: 'team' }).map((c) => c.place)).toEqual([1, 1, 3]);
    expect(finalPlacings(ctx.tournament, ctx.teams, ctx.matches).slice(0, 3).map((p) => p.place)).toEqual([1, 1, 3]);
  });

  it('nobody is a champion of a tournament without a single result', () => {
    const ctx = league(() => null);
    expect(podium(ctx.tournament, ctx.teams, ctx.matches.map((m) => ({ ...m, status: 'void' as const, scoreA: undefined, scoreB: undefined })))).toEqual([]);
  });

  it('teams of a group that nothing separates share the final place as well', () => {
    const state = level();
    startKnockout(state, seeded(1), ['B', 'C']);
    for (const m of state.matches.filter((x) => x.stage === 'knockout' && x.status === 'scheduled')) Object.assign(m, { status: 'played', teamB: m.teamB ?? 'B', winner: m.teamA });
    const places = new Map(finalPlacings({ ...state.rules, status: 'finished' }, state.teams, state.matches).map((p) => [p.teamId, p.place]));
    expect(places.get('D')).toBe(places.get('E'));
    expect(places.get('F')).toBeGreaterThan(places.get('E') as number);
  });
});

describe('a consolation too small to exist', () => {
  it('is said before the draw', () => {
    const lines = (n: number) => planLines({ ...rulesOf('petanca-eliminatoria'), preset: 'petanca-eliminatoria', teamSize: 2 }, n).join(' ');
    for (const n of [3, 4, 5]) expect(lines(n)).toMatch(/não há consolação/);
    expect(lines(6)).toMatch(/Consolação para quem perde o primeiro jogo/);
    expect(planLines({ ...rulesOf('petanca', { consolation: true }), preset: 'petanca', teamSize: 2 }, 9).join(' ')).toMatch(/não há consolação/);
    expect(planLines({ ...rulesOf('petanca', { consolation: true, qualifiers: 0 }), preset: 'petanca', teamSize: 2 }, 9).join(' ')).not.toMatch(/consolação/i);
  });
});

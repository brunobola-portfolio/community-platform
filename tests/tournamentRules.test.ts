import { describe, expect, it } from 'vitest';
import { byeScore, findPreset, matchResultError, matchTarget, presetFamilies, presetForModality, presetRules, validateScoring, variantsOf } from '../convex/lib/tournament/rules';
import { computeStandings, type StandingMatch } from '../convex/lib/tournament/standings';
import { lotOf, tieBreaksFor, type TieBreak } from '../convex/lib/tournament/tieBreaks';
import { rulesOf } from './support/tournamentSim';

const played = (teamA: string, teamB: string, scoreA: number, scoreB: number): StandingMatch => ({ teamA, teamB, scoreA, scoreB, status: 'played' });
const teams = (ids: string) => [...ids].map((id) => ({ id, name: `Equipa ${id}` }));
const order = (ids: string, matches: StandingMatch[], tieBreaks: TieBreak[]) =>
  computeStandings(teams(ids), matches, { ...findPreset('petanca').scoring, tieBreaks });

describe('first to 13', () => {
  const rules = rulesOf('petanca');
  it('the winner has exactly the target and the loser less', () => {
    expect(matchResultError(rules, { stage: 'league', round: 1 }, { scoreA: 13, scoreB: 8 })).toBeNull();
    expect(matchResultError(rules, { stage: 'league', round: 1 }, { scoreA: 0, scoreB: 13 })).toBeNull();
    expect(matchResultError(rules, { stage: 'league', round: 1 }, { scoreA: 12, scoreB: 8 })).toMatch(/exatamente 13/);
    expect(matchResultError(rules, { stage: 'league', round: 1 }, { scoreA: 14, scoreB: 8 })).toMatch(/ninguém pode ter 14/);
    expect(matchResultError(rules, { stage: 'league', round: 1 }, { scoreA: 13, scoreB: 13 })).toMatch(/Só uma equipa/);
  });

  it('the final stage may use another target', () => {
    expect(matchTarget(rules.scoring, { stage: 'knockout', round: 1 })).toBe(11);
    expect(matchResultError(rules, { stage: 'knockout', round: 1 }, { scoreA: 11, scoreB: 9 })).toBeNull();
    expect(matchResultError(rules, { stage: 'knockout', round: 1 }, { scoreA: 13, scoreB: 9 })).toMatch(/acaba aos 11/);
    expect(matchTarget({ ...rules.scoring, targetScoreKnockout: undefined }, { stage: 'consolation', round: 1 })).toBe(13);
  });

  it('against the clock the winner may stop short, never go over, and a level score is played on', () => {
    const timed = { ...rules, timeLimitMinutes: 45 };
    expect(matchResultError(timed, { stage: 'league', round: 1 }, { scoreA: 9, scoreB: 7 })).toBeNull();
    expect(matchResultError(timed, { stage: 'league', round: 1 }, { scoreA: 14, scoreB: 7 })).toMatch(/acaba aos 13/);
    expect(matchResultError(timed, { stage: 'league', round: 1 }, { scoreA: 7, scoreB: 7 })).toMatch(/mais uma mão/);
    expect(matchResultError(timed, { stage: 'knockout', round: 1 }, { scoreA: 7, scoreB: 7 })).toMatch(/mais uma mão/);
  });

  it('a pool with a decider needs a winner even in a game with draws', () => {
    const pools = rulesOf('futsal', { groupMode: 'barrage' });
    expect(matchResultError(pools, { stage: 'group', round: 1 }, { scoreA: 1, scoreB: 1 })).toMatch(/quem passa/);
    expect(matchResultError(rulesOf('futsal'), { stage: 'group', round: 1 }, { scoreA: 1, scoreB: 1 })).toBeNull();
  });

  it('the exempt team wins 13–7, 11–7, and in proportion in other games', () => {
    expect(byeScore({ targetScore: 13 })).toEqual({ won: 13, lost: 7 });
    expect(byeScore({ targetScore: 11 })).toEqual({ won: 11, lost: 7 });
    expect(byeScore({ targetScore: 5 })).toEqual({ won: 5, lost: 4 });
    expect(byeScore({ targetScore: 21 })).toEqual({ won: 21, lost: 11 });
    expect(byeScore({ fixedTotal: 600 })).toEqual({ won: 390, lost: 210 });
    expect(byeScore({})).toEqual({ won: 1, lost: 0 });
  });

  it('refuses rules that contradict each other', () => {
    const scoring = findPreset('petanca').scoring;
    expect(validateScoring(scoring)).toBeNull();
    expect(validateScoring({ ...scoring, targetScore: 0 })).toMatch(/1 a 999/);
    expect(validateScoring({ ...scoring, fixedTotal: 600 })).toMatch(/Escolha uma/);
    expect(validateScoring({ ...scoring, tieBreaks: ['diff', 'diff'] })).toMatch(/duas vezes/);
    expect(validateScoring({ ...scoring, tieBreaks: ['luck'] })).toMatch(/não conhece/);
  });
});

describe('presets', () => {
  it('shows one card per game and the ways of playing petanca behind it', () => {
    expect(presetFamilies().filter((p) => p.family === 'petanca').map((p) => p.id)).toEqual(['petanca']);
    expect(variantsOf('petanca-suico').map((p) => p.variant)).toEqual(['Jornadas e fase final', 'Séries de 4 com consolação', 'Jornadas por pontos marcados', 'Suíço', 'Eliminatória direta']);
    expect(variantsOf('sueca')).toEqual([]);
    expect(presetForModality('Torneio de Petanca').id).toBe('petanca');
  });

  it('decides every rule, so nothing is left from the preset before', () => {
    const keys = Object.keys(presetRules(findPreset('sueca'))).sort();
    for (const id of ['petanca', 'petanca-grupos', 'petanca-pontos', 'petanca-suico', 'futsal', 'snooker']) expect(Object.keys(presetRules(findPreset(id))).sort()).toEqual(keys);
    expect(presetRules(findPreset('petanca'))).toMatchObject({ format: 'rounds', roundCount: 5, qualifiers: 8, redraw: true, thirdPlace: true });
    expect(presetRules(findPreset('futsal'))).toMatchObject({ groupCount: 2, qualifiersPerGroup: 2, thirdPlace: true, redraw: undefined });
  });
});

describe('tie-breaks in the order the board chose', () => {
  // A, B and C with one win each, D with two: A beat B, but C met neither of them
  const some = [played('A', 'B', 13, 12), played('D', 'A', 13, 0), played('B', 'E', 13, 2), played('C', 'E', 13, 11), played('C', 'D', 12, 13)];

  it('leaves head-to-head out unless all the level teams met', () => {
    const table = order('ABCDE', some, ['headToHead', 'diff']);
    // A beat B, but C met neither: difference decides instead
    expect(table.map((r) => r.teamId)).toEqual(['D', 'B', 'C', 'A', 'E']);
  });

  it('uses head-to-head when only the teams that met are level', () => {
    const matches = [played('A', 'B', 13, 12), played('C', 'A', 13, 0), played('B', 'D', 13, 0)];
    expect(order('ABCD', matches, ['diff']).map((r) => r.teamId)).toEqual(['C', 'B', 'A', 'D']);
    expect(order('ABCD', [...matches, played('C', 'D', 13, 5)], ['headToHead', 'diff']).map((r) => r.teamId)).toEqual(['C', 'A', 'B', 'D']);
  });

  it('three that beat each other in a circle are separated by the points among them', () => {
    const circle = [played('A', 'B', 13, 5), played('B', 'C', 13, 11), played('C', 'A', 13, 12)];
    expect(order('ABC', circle, ['headToHead']).map((r) => r.teamId)).toEqual(['A', 'C', 'B']);
  });

  it('difference without the worst and without the best match', () => {
    const matches = [played('A', 'X', 13, 12), played('Y', 'A', 13, 0), played('B', 'X', 13, 5), played('Y', 'B', 13, 7)];
    const rows = new Map(order('ABXY', matches, ['diffNoWorst']).map((r) => [r.teamId, r]));
    expect(rows.get('A')).toMatchObject({ diff: -12, diffNoWorst: 1, diffNoBest: -13 });
    expect(rows.get('B')).toMatchObject({ diff: 2, diffNoWorst: 8, diffNoBest: -6 });
  });

  it('Buchholz adds the wins of the opponents, and an exempt round neither helps nor hurts', () => {
    const matches: StandingMatch[] = [
      played('A', 'B', 13, 5), played('C', 'D', 13, 5), { teamA: 'E', winner: 'E', scoreA: 13, scoreB: 7, status: 'bye' },
      played('A', 'C', 13, 5), played('E', 'B', 13, 5), { teamA: 'D', winner: 'D', scoreA: 13, scoreB: 7, status: 'bye' },
    ];
    const rows = new Map(order('ABCDE', matches, ['buchholz']).map((r) => [r.teamId, r]));
    expect(rows.get('E')).toMatchObject({ won: 2, played: 2, byes: 1, scored: 26, conceded: 12, buchholz: 2 + 0 });
    expect(rows.get('A')).toMatchObject({ won: 2, buchholz: 0 + 1 });
    expect(rows.get('C')).toMatchObject({ won: 1, buchholz: 1 + 2 });
    expect(rows.get('A')?.buchholzFine).toBe((rows.get('B')?.buchholz ?? 0) + (rows.get('C')?.buchholz ?? 0));
  });

  it('teams level on everything share the place; a draw of lots never does, and is always the same', () => {
    const level = [played('A', 'C', 13, 5), played('B', 'D', 13, 5)];
    expect(order('ABCD', level, ['wins', 'diff', 'scored']).map((r) => r.rank)).toEqual([1, 1, 3, 3]);
    const lots = order('ABCD', level, ['wins', 'draw']);
    expect(lots.map((r) => r.rank)).toEqual([1, 2, 3, 4]);
    expect(order('DCBA', [...level].reverse(), ['wins', 'draw']).map((r) => r.teamId)).toEqual(lots.map((r) => r.teamId));
    expect(lotOf('k57a1')).not.toBe(lotOf('k57a2'));
  });

  it('a walkover win counts for the team that stayed and nothing for the one that left', () => {
    const table = computeStandings([{ id: 'A', name: 'A' }, { id: 'B', name: 'B', withdrawn: true }], [{ teamA: 'B', teamB: 'A', winner: 'A', scoreA: 7, scoreB: 13, status: 'void' }], findPreset('petanca').scoring);
    expect(table[0]).toMatchObject({ teamId: 'A', won: 1, played: 1, diff: 6 });
    expect(table[1]).toMatchObject({ teamId: 'B', played: 0, lost: 0 });
  });

  it('Buchholz comes and goes with the Swiss system', () => {
    expect(tieBreaksFor(['wins', 'buchholz', 'scored', 'old-name'], false)).toEqual(['wins', 'scored']);
    expect(tieBreaksFor(['wins', 'buchholz', 'scored'], true)).toEqual(['wins', 'buchholz', 'scored']);
    expect(tieBreaksFor(undefined, true)).toBeUndefined();
  });
});

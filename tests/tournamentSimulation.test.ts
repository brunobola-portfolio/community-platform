import { describe, expect, it } from 'vitest';
import { barrageError } from '../convex/lib/tournament/barrage';
import { hasThirdPlace, knockoutRoundTotal } from '../convex/lib/tournament/bracket';
import { finalPlacings } from '../convex/lib/tournament/placings';
import { effectiveRounds, pairKey } from '../convex/lib/tournament/pairing';
import { phaseOf, undrawnMatches } from '../convex/lib/tournament/phase';
import type { FormatRules } from '../convex/lib/tournament/rules';
import { drawn, playAll, rulesOf, seeded } from './support/tournamentSim';

/**
 * Whole tournaments played by the same code the server runs: every format,
 * from 3 to 40 teams, odd numbers and teams that leave included.
 */

const FORMATS: { name: string; rules: FormatRules; min?: number }[] = [
  { name: 'petanca: jornadas e fase final', rules: rulesOf('petanca') },
  { name: 'jornadas com quadro fixo e consolação', rules: rulesOf('petanca', { redraw: false, consolation: true, qualifiers: 4 }) },
  { name: 'jornadas sem fase final', rules: rulesOf('petanca', { qualifiers: 0 }) },
  { name: 'suíço', rules: rulesOf('petanca-suico') },
  { name: 'suíço com fase final', rules: rulesOf('petanca-suico', { qualifiers: 4, thirdPlace: true, redraw: true }) },
  { name: 'grupos com barragem', rules: rulesOf('petanca-grupos') },
  { name: 'barragem, novo sorteio e consolação', rules: rulesOf('petanca-grupos', { redraw: true, consolation: true }) },
  { name: 'eliminatória com consolação', rules: rulesOf('petanca-eliminatoria') },
  { name: 'séries, consolação e complementar com 3.º lugar', rules: rulesOf('petanca-grupos', { complementary: true, sideThirdPlace: true }) },
  { name: 'eliminatória, consolação e complementar', rules: rulesOf('petanca-eliminatoria', { complementary: true }) },
  { name: 'jornadas por pontos marcados', rules: rulesOf('petanca-pontos', { consolation: true, complementary: true }) },
  { name: 'eliminatória com novo sorteio', rules: rulesOf('petanca-eliminatoria', { redraw: true }) },
  { name: 'futsal: 1 grupo', rules: rulesOf('futsal', { groupCount: 1 }) },
  { name: 'futsal: 2 grupos e consolação', rules: rulesOf('futsal', { consolation: true }), min: 4 },
  { name: 'sueca', rules: rulesOf('sueca') },
  { name: 'snooker', rules: rulesOf('snooker') },
  { name: 'jornadas à Sueca', rules: rulesOf('sueca', { format: 'rounds', qualifiers: 0, roundCount: 4 }) },
];

const SIZES = Array.from({ length: 38 }, (_, i) => i + 3);
const canDraw = (rules: FormatRules, n: number, min = 3) => n >= min && !(rules.groupMode === 'barrage' && barrageError(n));

describe.each(FORMATS)('$name', ({ rules, min }) => {
  it('plays to the end with 3 to 40 teams and places everyone once', () => {
    for (const n of SIZES.filter((size) => canDraw(rules, size, min))) {
      const random = seeded(n * 7919);
      const state = playAll(drawn(rules, n, random), random);
      const placings = finalPlacings({ ...rules, status: 'finished' }, state.teams, state.matches);
      expect(new Set(placings.map((p) => p.teamId)).size, `${n} teams`).toBe(placings.length);
      expect(placings, `${n} teams`).toHaveLength(n);
      expect(placings.filter((p) => p.place === 1).length, `${n} teams`).toBeGreaterThanOrEqual(1);
      expect(phaseOf(state)).toMatchObject({ pending: 0, draws: [], canFinish: true, undrawn: 0 });
    }
  });

  it('never gets stuck when teams leave', () => {
    for (const n of SIZES.filter((size) => canDraw(rules, size, min))) {
      for (const seed of [1, 2, 3]) {
        const random = seeded(n * 104729 + seed);
        const state = playAll(drawn(rules, n, random), random, { leave: 0.12 });
        const placings = finalPlacings({ ...rules, status: 'finished' }, state.teams, state.matches);
        expect(new Set(placings.map((p) => p.teamId)).size).toBe(placings.length);
        const staying = state.teams.filter((t) => !t.withdrawn).map((t) => t._id);
        expect(placings.map((p) => p.teamId)).toEqual(expect.arrayContaining(staying));
      }
    }
  });

  it('never puts a team in two matches of the same round, nor against itself', () => {
    for (const n of SIZES.filter((size) => canDraw(rules, size, min) && size % 3 === 0)) {
      const random = seeded(n);
      const state = playAll(drawn(rules, n, random), random);
      const seen = new Set<string>();
      // The final and the 3rd place match share a round, and have four different teams
      const sides = state.matches.filter((m) => m.status !== 'bye').flatMap((m) => [m.teamA, m.teamB].map((team) => `${m.stage}|${m.round}|${team}`));
      const twice = sides.filter((key) => seen.size === seen.add(key).size);
      expect(twice, `${n} teams`).toEqual([]);
    }
  });
});

describe('rounds for everyone', () => {
  it.each(['petanca', 'petanca-suico'])('%s: same number of rounds for all, exempt once at most, nobody met twice', (preset) => {
    for (const n of SIZES) {
      const rules = rulesOf(preset, { qualifiers: 0 });
      const random = seeded(n * 31);
      const state = playAll(drawn(rules, n, random), random);
      const rounds = effectiveRounds(5, n);
      const met = new Map<string, number>();
      for (const team of state.teams) {
        const mine = state.matches.filter((m) => m.teamA === team._id || m.teamB === team._id);
        expect(mine, `${n} teams`).toHaveLength(rounds);
        expect(mine.filter((m) => m.status === 'bye').length, `${n} teams`).toBeLessThanOrEqual(1);
      }
      for (const m of state.matches) if (m.teamA && m.teamB) met.set(pairKey(m.teamA, m.teamB), (met.get(pairKey(m.teamA, m.teamB)) ?? 0) + 1);
      // Paired by results, a small Swiss may run out of new opponents in its last rounds
      if (preset === 'petanca' || n >= 12) expect(Math.max(...met.values()), `${n} teams`).toBe(1);
    }
  });

  it('counts what is still to be drawn, down to zero', () => {
    const rules = rulesOf('petanca-suico', { qualifiers: 4, redraw: true, thirdPlace: true });
    const random = seeded(5);
    const state = drawn(rules, 11, random);
    // Four rounds of five, then two semi-finals, the final and the 3rd place match
    expect(undrawnMatches(state)).toBe(4 * 5 + 4);
    let last = Infinity;
    playAll(state, random, { onStep: (s) => {
      if (s.matches.some((m) => m.stage === 'knockout')) return;
      expect(undrawnMatches(s)).toBeLessThanOrEqual(last);
      last = undrawnMatches(s);
    } });
    expect(undrawnMatches(state)).toBe(0);
  });
});

describe('drawing the winners again', () => {
  it('ends in one final, with a 3rd place match whenever two semi-finals were played', () => {
    for (const n of SIZES) {
      const random = seeded(n * 13);
      const state = playAll(drawn(rulesOf('petanca-eliminatoria', { redraw: true, consolation: false }), n, random), random);
      const total = knockoutRoundTotal(state.matches);
      const last = state.matches.filter((m) => m.round === total);
      expect(last.filter((m) => !m.thirdPlace)).toHaveLength(1);
      expect(last.filter((m) => m.thirdPlace)).toHaveLength(hasThirdPlace(n) ? 1 : 0);
      expect(state.matches.filter((m) => m.status === 'played')).toHaveLength(n - 1 + (hasThirdPlace(n) ? 1 : 0));
    }
  });
});

import { describe, expect, it } from 'vitest';
import { durationMinutes, durationText, planOf, totalMatches } from '../convex/lib/tournament/estimate';
import { phaseOf, undrawnMatches } from '../convex/lib/tournament/phase';
import { findPreset, presetRules, type FormatRules } from '../convex/lib/tournament/rules';
import { changesStructure, settingsChanges, type TournamentSettings } from '../convex/lib/tournament/settings';
import { extraColumns, orderText, planLines, timeText } from '../utils/tournamentText';
import { drawn, playAll, rulesOf, seeded } from './support/tournamentSim';

const settings = (preset: string, extra: Partial<TournamentSettings> = {}): TournamentSettings => {
  const { teamSize, scoreLabel, gamesPerMatch } = findPreset(preset);
  return { ...presetRules(findPreset(preset)), preset, teamSize, scoreLabel, gamesPerMatch, publicResults: true, showPlayers: false, ...extra } as TournamentSettings;
};
const text = (rules: FormatRules, preset: string, teams: number) => planLines({ ...rules, preset, teamSize: 2 }, teams).join(' ');

describe('saving the rules', () => {
  it('after the draw, sending the same rules back is not a change of structure', () => {
    const current = settings('petanca');
    expect(changesStructure(current, { ...current })).toBe(false);
    expect(changesStructure(settings('futsal'), { redraw: false, consolation: false, groupMode: 'all' })).toBe(false);
    expect(changesStructure(current, { tables: 6, timeLimitMinutes: 50, notes: 'Almoço às 13h' })).toBe(false);
    expect(changesStructure(current, { roundCount: 4 })).toBe(true);
    expect(changesStructure(current, { redraw: !current.redraw })).toBe(true);
  });

  it('refuses numbers out of range in words', () => {
    const current = settings('petanca');
    expect(() => settingsChanges(current, { roundCount: 0 })).toThrow(/jornadas/);
    expect(() => settingsChanges(current, { qualifiers: 1 })).toThrow(/fase final/);
    expect(() => settingsChanges(current, { timeLimitMinutes: 2 })).toThrow(/tempo/);
    expect(() => settingsChanges(current, { teamSize: 2.5 })).toThrow(/jogadores/);
  });

  it('zero or off clears the field instead of storing it', () => {
    const changes = settingsChanges(settings('petanca'), { tables: 0, timeLimitMinutes: 0, freeTables: false, consolation: false });
    expect(changes).toMatchObject({ tables: undefined, timeLimitMinutes: undefined, freeTables: undefined, consolation: undefined });
    expect('tables' in changes).toBe(true);
  });

  it('Sueca keeps its total in step with the number of games', () => {
    expect(settingsChanges(settings('sueca'), { gamesPerMatch: 4 }).scoring?.fixedTotal).toBe(480);
  });

  it('leaving the Swiss system takes Buchholz out of the tie-breaks', () => {
    const swiss = settings('petanca-suico');
    expect(swiss.scoring.tieBreaks).toContain('buchholz');
    expect(settingsChanges(swiss, { pairing: 'random' }).scoring?.tieBreaks).not.toContain('buchholz');
  });
});

describe('what a draw will produce', () => {
  const FORMATS: [string, FormatRules][] = [
    ['petanca', rulesOf('petanca')],
    ['petanca-suico', rulesOf('petanca-suico')],
    ['petanca-grupos', rulesOf('petanca-grupos')],
    ['sueca', rulesOf('sueca')],
    ['futsal', rulesOf('futsal')],
  ];

  it.each(FORMATS)('%s: the matches announced are the ones that get played', (preset, rules) => {
    for (const n of [4, 6, 7, 8, 11, 13, 16, 24]) {
      const state = drawn(rules, n, seeded(n));
      const announced = totalMatches(planOf(rules, n));
      playAll(state, seeded(n + 1));
      expect(state.matches.filter((m) => m.status === 'played'), `${preset} com ${n}`).toHaveLength(announced);
    }
  });

  it('the count of matches left starts at the number announced', () => {
    for (const preset of ['petanca', 'petanca-suico', 'petanca-grupos']) {
      const state = drawn(rulesOf(preset), 13, seeded(3));
      expect(phaseOf(state).pending + undrawnMatches(state), preset).toBe(totalMatches(planOf(state.rules, 13)));
    }
  });

  it('time: more courts never take longer, and the minutes per match are used', () => {
    const rules = rulesOf('petanca');
    const plan = planOf(rules, 16);
    const at = (courts: number) => durationMinutes(rules, plan, courts, 40);
    expect([1, 2, 4, 8, 20].map(at)).toEqual([...[1, 2, 4, 8, 20].map(at)].sort((a, b) => b - a));
    expect(durationMinutes(rules, plan, 8, 40)).toBe((plan.first.length + plan.final.length) * 40);
    expect([durationText(330), durationText(45), durationText(120)]).toEqual(['5 h 30', '45 minutos', '2 h']);
  });

  it('says it in words, odd numbers and rounds that do not fit included', () => {
    expect(text(rulesOf('petanca'), 'petanca', 13)).toMatch(/5 jornadas para todos, 6 jogos por jornada a 13 pontos.*isenta.*Fase final com 8 equipas a 11 pontos/);
    expect(text(rulesOf('petanca', { roundCount: 6 }), 'petanca', 4)).toMatch(/Pediu 6 jornadas, mas com 4 equipas só cabem 3/);
    expect(text(rulesOf('petanca-grupos'), 'petanca-grupos', 11)).toMatch(/2 séries de 4 e 1 série de 3/);
    expect(text(rulesOf('petanca-suico'), 'petanca-suico', 12)).toMatch(/depois de acabar a anterior/);
    expect(planLines({ ...rulesOf('sueca'), teamSize: 2 }, 8)).toEqual([]);
    expect(timeText({ ...rulesOf('petanca'), preset: 'petanca', teamSize: 2, tables: 1 }, 8, 40)).toContain('com 1 pista.');
  });
});

describe('the order of the table in words', () => {
  it('older games keep their sentence; a chosen order is read out', () => {
    expect(orderText(rulesOf('sueca').scoring)).toBe('Ordem: total de pontos; desempate por vitórias, diferença de pontos e confronto direto.');
    const { scoring } = rulesOf('petanca');
    expect(orderText({ ...scoring, tieBreaks: ['headToHead', 'diff'] })).toMatch(/^Ordem: vitórias; desempate por confronto direto e diferença/);
    expect(orderText({ ...scoring, tieBreaks: [] })).toBe('Ordem: vitórias.');
  });

  it('Buchholz has a column only in the Swiss system', () => {
    const keys = (rules: FormatRules) => extraColumns(rules).map((c) => c.key);
    expect(keys(rulesOf('petanca-suico'))).toContain('buchholz');
    expect(keys({ ...rulesOf('petanca-suico'), pairing: 'random' })).not.toContain('buchholz');
    expect(keys(rulesOf('sueca'))).toEqual([]);
  });
});

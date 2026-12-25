import { describe, expect, it } from 'vitest';
import { drawKnockoutRound, startKnockout, undoLastDraw } from '../convex/lib/tournament/draw';
import { recordResult } from '../convex/lib/tournament/engine';
import { isPending, type TournamentState } from '../convex/lib/tournament/model';
import { phaseOf } from '../convex/lib/tournament/phase';
import { drawn, play, rulesOf, seeded } from './support/tournamentSim';

const playDrawn = (state: TournamentState) => {
  const random = seeded(9);
  for (let m = state.matches.find(isPending); m; m = state.matches.find(isPending)) play(state, m, random);
};
const ofStage = (state: TournamentState, stage: string) => state.matches.filter((m) => m.stage === stage);

describe('taking the final stage back', () => {
  it.each([
    ['jornadas', rulesOf('petanca', { consolation: true, qualifiers: 4 }), 10],
    ['quadro fixo', rulesOf('petanca', { redraw: false, qualifiers: 4 }), 9],
    ['suíço', rulesOf('petanca-suico', { qualifiers: 2, roundCount: 1 }), 8],
    ['barragem', rulesOf('petanca-grupos', { consolation: true }), 8],
    ['grupos', rulesOf('futsal'), 8],
  ] as const)('%s: a wrong result is corrected without losing the day', (_, rules, n) => {
    const state = drawn(rules, n, seeded(4));
    playDrawn(state);
    const before = state.matches.length;
    startKnockout(state, seeded(1));
    const first = state.matches[0];
    const swap = { scoreA: first.scoreB as number, scoreB: first.scoreA as number };
    expect(() => recordResult(state, first._id, swap)).toThrow(/Anular o último sorteio/);
    expect(undoLastDraw(state)).toBe('Fase final');
    expect(state.matches).toHaveLength(before);
    expect(phaseOf(state).draws.map((d) => d.kind)).toEqual(['knockout']);
    if (rules.groupMode !== 'barrage') recordResult(state, first._id, swap);
    startKnockout(state, seeded(2));
    expect(ofStage(state, 'knockout').length).toBeGreaterThan(0);
  });

  it('is refused once the final stage, or the consolation, has a result', () => {
    for (const stage of ['knockout', 'consolation']) {
      const state = drawn(rulesOf('petanca', { consolation: true, qualifiers: 4 }), 10, seeded(4));
      playDrawn(state);
      startKnockout(state, seeded(1));
      play(state, ofStage(state, stage).find((m) => isPending(m) && m.teamA && m.teamB) as TournamentState['matches'][number], seeded(2));
      expect(() => undoLastDraw(state), stage).toThrow(/já tem resultados/);
    }
  });

  it('goes back one draw at a time', () => {
    const state = drawn(rulesOf('petanca'), 8, seeded(4));
    playDrawn(state);
    startKnockout(state, seeded(1));
    playDrawn(state);
    drawKnockoutRound(state, seeded(1));
    expect(undoLastDraw(state)).toBe('Meias-finais');
    expect(() => undoLastDraw(state)).toThrow(/já tem resultados/);
  });

  it('a straight knockout has nothing before it to go back to', () => {
    expect(() => undoLastDraw(drawn(rulesOf('petanca-eliminatoria'), 8, seeded(1)))).toThrow(/Refazer sorteio/);
  });
});

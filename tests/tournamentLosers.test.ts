import { describe, expect, it } from 'vitest';
import { tournamentSummary } from '../convex/lib/aiChat/tournament';
import { drawSideBracket, startKnockout, undoLastDraw } from '../convex/lib/tournament/draw';
import { recordResult } from '../convex/lib/tournament/engine';
import { planOf, totalMatches } from '../convex/lib/tournament/estimate';
import { isPending, type TournamentState } from '../convex/lib/tournament/model';
import { phaseOf } from '../convex/lib/tournament/phase';
import { sidePlacings } from '../convex/lib/tournament/placings';
import { matchResultError, matchTarget, type SideStage } from '../convex/lib/tournament/rules';
import { settingsChanges } from '../convex/lib/tournament/settings';
import { setWithdrawn } from '../convex/lib/tournament/withdrawal';
import { howToPlay } from '../utils/tournamentHowTo';
import { howToHtml, standingsHtml } from '../utils/tournamentPrint';
import { roundsOf, sideResults, sideStagesOf, type ViewTeam } from '../utils/tournamentView';
import { drawn, ordered, play, playAll, rulesOf, seeded, win } from './support/tournamentSim';

/** "Consolação" and "complementar": the brackets of those who lose. */

const ofStage = (state: TournamentState, stage: string) => state.matches.filter((m) => m.stage === stage);
const playStage = (state: TournamentState, stage: string, round?: number) => {
  for (const m of ofStage(state, stage).filter((x) => isPending(x) && (round === undefined || x.round === round))) win(state, m);
};
const teamsIn = (state: TournamentState, stage: string) => new Set(ofStage(state, stage).flatMap((m) => [m.teamA, m.teamB]).filter(Boolean));
const viewTeams = (state: TournamentState): ViewTeam[] => state.teams.map((t) => ({ ...t, code: t._id, players: [] }));

/** 32 teams in pools of 4: 16 go to the main bracket and 16 to the consolation. */
function pools(n: number, extra = {}): TournamentState {
  const random = seeded(n);
  const state = drawn(rulesOf('petanca-grupos', extra), n, random);
  for (let m = state.matches.find((x) => isPending(x) && x.teamA && x.teamB); m; m = state.matches.find((x) => isPending(x) && x.teamA && x.teamB)) play(state, m, random);
  startKnockout(state, random);
  return state;
}

describe('pools of 4: two to the main bracket, two to the consolation', () => {
  it('shares everyone out, and pools do not replay in the first round of either', () => {
    for (const n of [8, 12, 16, 24, 32, 40]) {
      const state = pools(n);
      const [main, second] = [teamsIn(state, 'knockout'), teamsIn(state, 'consolation')];
      expect([main.size, second.size], `${n} teams`).toEqual([n / 2, n / 2]);
      expect([...second].some((id) => main.has(id))).toBe(false);
      const group = (id?: string) => state.teams.find((t) => t._id === id)?.group;
      const again = state.matches.filter((m) => m.round === 1 && (m.stage === 'knockout' || m.stage === 'consolation') && m.teamA && m.teamB && group(m.teamA) === group(m.teamB));
      expect(again, `${n} teams`).toEqual([]);
    }
  });
});

describe('the complementary', () => {
  it('takes whoever loses the first match in the consolation, once those are over', () => {
    const state = pools(16, { complementary: true });
    expect(phaseOf(state).draws).toEqual([]);
    expect(() => drawSideBracket(state, 'complementary', seeded(1))).toThrow(/Ainda não se sabe quem vai à complementar/);
    playStage(state, 'consolation', 1);
    expect(phaseOf(state).draws).toEqual([{ kind: 'complementary', teams: 4, label: 'complementar' }]);
    const losers = ofStage(state, 'consolation').filter((m) => m.round === 1).map((m) => (m.winner === m.teamA ? m.teamB : m.teamA));
    expect(drawSideBracket(state, 'complementary', seeded(1))).toBe(4);
    expect(teamsIn(state, 'complementary')).toEqual(new Set(losers));
    expect(() => drawSideBracket(state, 'complementary', seeded(1))).toThrow(/já foi sorteada/);
  });

  it('is taken back by a correction while nobody played it, and refuses it afterwards', () => {
    const state = pools(16, { complementary: true });
    playStage(state, 'consolation', 1);
    drawSideBracket(state, 'complementary', seeded(1));
    const first = ofStage(state, 'consolation')[0];
    expect(win(state, first, first.teamB).undone).toBe(true);
    expect(ofStage(state, 'complementary')).toEqual([]);
    drawSideBracket(state, 'complementary', seeded(1));
    playStage(state, 'complementary', 1);
    expect(() => win(state, first, first.teamA)).toThrow(/complementar já tem resultados/);
    // A score that does not change who won is still just a correction
    expect(win(state, first, first.teamB, 3).undone).toBe(false);
  });

  it('comes after the consolation of a straight knockout too, and each draw can be taken back alone', () => {
    const state = ordered('petanca-eliminatoria', 16, { complementary: true });
    playStage(state, 'knockout', 1);
    expect(drawSideBracket(state, 'consolation', seeded(1))).toBe(8);
    expect(undoLastDraw(state)).toBe('Consolação');
    expect([ofStage(state, 'consolation').length, ofStage(state, 'knockout').length > 8]).toEqual([0, true]);
    drawSideBracket(state, 'consolation', seeded(1));
    playStage(state, 'consolation', 1);
    expect(phaseOf(state).draws.map((d) => d.kind)).toEqual(['complementary']);
    expect(drawSideBracket(state, 'complementary', seeded(1))).toBe(4);
    expect(undoLastDraw(state)).toBe('Complementar');
    expect(ofStage(state, 'consolation').some((m) => m.status === 'played')).toBe(true);
    expect(() => undoLastDraw(state)).toThrow(/Refazer sorteio/);
  });

  it('is not promised by a tournament that has none, nor by a consolation too small', () => {
    const none = pools(16);
    playStage(none, 'consolation', 1);
    expect(() => drawSideBracket(none, 'complementary', seeded(1))).toThrow(/não tem complementar/);
    const small = pools(8, { complementary: true });
    playStage(small, 'consolation');
    expect(phaseOf(small).draws).toEqual([]);
  });

  it('a team that goes home does not go to it', () => {
    const state = pools(16, { complementary: true });
    playStage(state, 'consolation', 1);
    const first = ofStage(state, 'consolation')[0];
    setWithdrawn(state, first.teamB as string, true);
    expect(phaseOf(state).draws).toEqual([{ kind: 'complementary', teams: 3, label: 'complementar' }]);
  });
});

describe('places of the losers\' brackets', () => {
  const finished = (extra = {}) => {
    const random = seeded(12);
    return playAll(drawn(rulesOf('petanca-grupos', { complementary: true, ...extra }), 24, random), random);
  };
  const placesOf = (state: TournamentState, side: SideStage) => sidePlacings(side, state.matches).map((p) => p.place);

  it('go up to 4th, with a match for 3rd or sharing it', () => {
    expect(placesOf(finished(), 'consolation')).toEqual([1, 2, 3, 3]);
    const played = finished({ sideThirdPlace: true });
    expect(placesOf(played, 'consolation')).toEqual([1, 2, 3, 4]);
    expect(placesOf(played, 'complementary')).toEqual([1, 2, 3, 4]);
    expect(ofStage(played, 'consolation').filter((m) => m.thirdPlace)).toHaveLength(1);
  });

  it('show on the page, in the rounds and on paper; nothing before the final', () => {
    const state = finished({ sideThirdPlace: true });
    expect(sideResults(viewTeams(state), state.matches).map((r) => r.label)).toEqual(['Consolação', 'Complementar']);
    expect(sideStagesOf(state.matches)).toEqual(['consolation', 'complementary']);
    const rounds = roundsOf(state.matches, viewTeams(state), state.rules);
    expect(rounds.map((r) => r.label)).toEqual(expect.arrayContaining(['Consolação · Final', 'Complementar · Final']));
    expect(new Set(rounds.map((r) => r.key)).size).toBe(rounds.length);
    const tournament = { ...state.rules, status: 'finished' as const, scoreLabel: 'Pontos', teamSize: 2, preset: 'petanca-grupos' };
    const ctx = { brand: { siteName: 'Clube' }, title: 'Torneio', when: 'hoje', tournament, teams: viewTeams(state), matches: state.matches };
    expect(standingsHtml(ctx, 'agora')).toMatch(/<caption>Consolação<\/caption>[\s\S]*<caption>Complementar<\/caption>/);
    expect(howToHtml(ctx)).toContain('Quem não passa à fase final continua a jogar');
    expect(sideResults(viewTeams(state), pools(24).matches)).toEqual([]);
  });
});

describe('planning the day', () => {
  it('counts the matches of the three brackets close to what is played', () => {
    for (const [preset, n] of [['petanca-grupos', 16], ['petanca-grupos', 32], ['petanca-eliminatoria', 32]] as const) {
      const rules = rulesOf(preset, { complementary: true, sideThirdPlace: true });
      const random = seeded(n);
      const state = playAll(drawn(rules, n, random), random);
      expect(totalMatches(planOf(rules, n)), `${preset} ${n}`).toBe(state.matches.filter((m) => m.status === 'played').length);
    }
  });

  it('says how it is played before the draw', () => {
    const titles = (preset: string, extra = {}) => howToPlay({ ...rulesOf(preset, extra), preset, teamSize: 2 }).map((s) => s.title);
    expect(titles('petanca-grupos', { complementary: true })).toEqual(['Séries de 4 equipas', 'Fase final', 'Consolação', 'Complementar', 'Lugares na série', 'Bolas']);
    expect(titles('petanca-eliminatoria', { complementary: true })).toEqual(['Quadro principal', 'Consolação', 'Complementar', 'Bolas']);
    expect(titles('petanca-suico', { consolation: true })).not.toContain('Consolação');
    expect(titles('sueca')).toEqual(['Todos contra todos', 'Quem fica à frente']);
    const scored = howToPlay({ ...rulesOf('petanca-pontos'), preset: 'petanca-pontos', teamSize: 3 });
    expect(scored[0].text).toMatch(/mesmo nos jogos que perder/);
    expect(scored[scored.length - 1].text).toBe('2 bolas por jogador.');
  });
});

describe('the decider of a pool may be shorter', () => {
  const rules = rulesOf('petanca-grupos');
  const short = { ...rules, scoring: { ...rules.scoring, targetScoreBarrage: 11 } };
  it('to 11 there and to 13 in the other matches', () => {
    expect([1, 2, 3].map((round) => matchTarget(short.scoring, { stage: 'group', round }))).toEqual([13, 13, 11]);
    expect(matchResultError(short, { stage: 'group', round: 3 }, { scoreA: 11, scoreB: 4 })).toBeNull();
    expect(matchTarget(rules.scoring, { stage: 'group', round: 3 })).toBe(13);
    expect(howToPlay(short)[0].text).toContain('barragem, um jogo a 11 pontos');
  });

  it('does not outlive the pools, nor do the brackets the consolation they come from', () => {
    const base = { ...short, preset: 'petanca-grupos', teamSize: 2, scoreLabel: 'Pontos', thirdPlace: true, publicResults: true, showPlayers: false, complementary: true, sideThirdPlace: true };
    expect(settingsChanges(base, { groupMode: 'all' }).scoring?.targetScoreBarrage).toBeUndefined();
    expect(settingsChanges(base, { consolation: false })).toMatchObject({ complementary: undefined, sideThirdPlace: undefined });
    expect(settingsChanges(base, { tables: 4 })).not.toHaveProperty('scoring');
  });
});

describe('rounds ranked by points scored', () => {
  it('the points of a lost match count, and a full tie waits for the board', () => {
    const state = ordered('petanca-pontos', 4, { roundCount: 1, qualifiers: 2 });
    const [first, second] = state.matches;
    recordResult(state, first._id, { scoreA: 13, scoreB: 12 });
    recordResult(state, second._id, { scoreA: 13, scoreB: 2 });
    // The two winners have 13 points each; the 12 of the loser of the first match beat nobody's 13
    expect(startKnockout(state, seeded(1)).count).toBe(2);
    expect(teamsIn(state, 'knockout')).toEqual(new Set([first.teamA, second.teamA]));
  });
});

describe('what the assistant reads about it', () => {
  it('has the rules in plain words, the pools by name and who won each bracket', () => {
    const random = seeded(4), state = playAll(pools(16, { complementary: true }), random);
    const text = JSON.stringify(tournamentSummary({
      event: { title: 'Torneio de Petanca', slug: 'petanca', date: '2026-12-27T09:00' },
      tournament: { ...state.rules, _id: 't', status: 'finished', scoreLabel: 'Pontos' } as never, teams: viewTeams(state), matches: state.matches,
    }));
    expect(text).toMatch(/"como_se_joga":\["Séries de 4 equipas/);
    expect(text).toContain('"grupo":"Série A"');
    expect(text).toMatch(/"quadro":"Consolação","lugares":\["1\.º/);
    expect(text).toMatch(/"quadro":"Complementar","lugares":\["1\.º/);
  });
});

describe('nothing promised that will not happen', () => {
  it('names no 3rd place in a side bracket while that match is still to be played', () => {
    const state = pools(16, { sideThirdPlace: true });
    for (const round of [1, 2]) playStage(state, 'consolation', round);
    const [final, third] = [false, true].map((t) => ofStage(state, 'consolation').find((m) => m.round === 3 && Boolean(m.thirdPlace) === t)!);
    win(state, final);
    expect(sidePlacings('consolation', state.matches).map((p) => p.place)).toEqual([1, 2]);
    win(state, third);
    expect(sidePlacings('consolation', state.matches).map((p) => p.place)).toEqual([1, 2, 3, 4]);
  });

  it('counts the matches of brackets still to be drawn, from the first draw to the last', () => {
    for (const n of [16, 32]) {
      const rules = rulesOf('petanca-grupos', { complementary: true });
      const state = drawn(rules, n, seeded(n));
      const all = () => state.matches.filter((m) => m.status !== 'bye' && m.status !== 'void').length + phaseOf(state).undrawn;
      const announced = totalMatches(planOf(rules, n));
      expect(all(), `${n} teams, drawn`).toBe(announced);
      playAll(state, seeded(n), { onStep: () => expect(all(), `${n} teams`).toBe(announced) });
    }
  });

  it('a straight knockout has one target, and the rules of the day say it', () => {
    const rounds = rulesOf('petanca');
    const changes = settingsChanges({ ...rounds, preset: 'petanca', teamSize: 2, scoreLabel: 'Pontos' } as never, { format: 'knockout' });
    expect(changes.scoring?.targetScoreKnockout).toBeUndefined();
    expect(howToPlay({ ...rounds, format: 'knockout' })[0].text).toContain('a 11 pontos');
    expect(howToPlay({ ...rounds, qualifiers: 2 }).map((s) => s.text).join(' ')).not.toContain('3.º lugar');
  });

  it('pools do not replay in the consolation, not even with 13 teams', () => {
    for (let seed = 1; seed <= 30; seed++) {
      const random = seeded(seed), state = drawn(rulesOf('petanca-grupos'), 13, random);
      for (let m = state.matches.find((x) => isPending(x) && x.teamA && x.teamB); m; m = state.matches.find((x) => isPending(x) && x.teamA && x.teamB)) play(state, m, random);
      startKnockout(state, random);
      const group = (id?: string) => state.teams.find((t) => t._id === id)?.group;
      const replayed = state.matches.filter((m) => m.round === 1 && (m.stage === 'consolation' || m.stage === 'knockout') && m.teamA && m.teamB && group(m.teamA) === group(m.teamB));
      expect(replayed, `seed ${seed}`).toEqual([]);
    }
  });
});

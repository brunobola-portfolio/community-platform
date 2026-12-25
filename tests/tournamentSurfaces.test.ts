import { describe, expect, it } from 'vitest';
import { drawKnockoutRound, startKnockout } from '../convex/lib/tournament/draw';
import { isPending, type TournamentState } from '../convex/lib/tournament/model';
import { publicTeamName } from '../convex/lib/tournament/teamNames';
import type { FormatRules } from '../convex/lib/tournament/rules';
import { pages } from '../components/tournament/venueSlides';
import { nextStep, ofRound } from '../pages/admin/tournaments/nextStep';
import { certificatesFor, certificatesHtml } from '../utils/tournamentCertificates';
import { bracketHtml, roundSheetsHtml, standingsHtml, type PrintContext } from '../utils/tournamentPrint';
import { exemptText, tableTitle } from '../utils/tournamentText';
import { cutoffTies, finalTable, phaseFor, podium, progress, roundsOf, sideResults, undoableDraw, type ViewTeam } from '../utils/tournamentView';
import { drawn, play, playAll, rulesOf, seeded } from './support/tournamentSim';

/** The state of the engine as the screens and the paper receive it. */
function contextOf(state: TournamentState, status: 'running' | 'finished' = 'running', preset = 'petanca'): PrintContext {
  return {
    brand: { siteName: 'ACR Vila Nova', color: '#1d4ed8' },
    title: 'Torneio de Petanca',
    when: 'Sábado, 6 de junho às 9:00',
    tournament: { ...state.rules, status, preset, scoreLabel: 'Pontos', teamSize: 2 },
    teams: state.teams.map((t): ViewTeam => ({ ...t, code: t._id, players: [`Ana ${t._id}`, `Rui ${t._id}`] })),
    matches: state.matches,
  };
}
const playFirstStage = (state: TournamentState) => {
  const random = seeded(9);
  for (let m = state.matches.find(isPending); m; m = state.matches.find(isPending)) play(state, m, random);
};

describe('every screen, at every moment of the day', () => {
  const FORMATS: [string, FormatRules][] = [
    ['petanca', rulesOf('petanca', { consolation: true })],
    ['petanca-suico', rulesOf('petanca-suico')],
    ['petanca-grupos', rulesOf('petanca-grupos', { redraw: true })],
    ['petanca-eliminatoria', rulesOf('petanca-eliminatoria')],
    ['sueca', rulesOf('sueca')],
    ['futsal', rulesOf('futsal')],
  ];

  it.each(FORMATS)('%s: always says what to do next and never reads 100% too early', (preset, rules) => {
    for (const n of [6, 9, 13]) {
      const state = drawn(rules, n, seeded(n));
      playAll(state, seeded(n + 5), {
        leave: 0.03,
        onStep: (now) => {
          const { tournament, teams, matches } = contextOf(now, 'running', preset);
          const { pending, undrawn, draws, canFinish } = phaseFor(tournament, teams, matches);
          expect(nextStep({ ...tournament, status: 'running' }, teams, matches).text).not.toMatch(/undefined|NaN/);
          if (pending || undrawn || draws.length) expect(canFinish).toBe(false);
          if (pending) expect(progress(matches, undrawn).percent).toBeLessThan(100);
        },
      });
      const ctx = contextOf(state, 'finished', preset);
      for (const html of [roundSheetsHtml(ctx), standingsHtml(ctx, 'agora'), bracketHtml(ctx), certificatesHtml(ctx, { kind: 'podium', per: 'player' })]) {
        expect(html).not.toMatch(/undefined|NaN|\[object/);
      }
      expect(podium(ctx.tournament, ctx.teams, ctx.matches)[0], `${preset} com ${n}`).toBeDefined();
    }
  });
});

describe('rounds as people read them', () => {
  it('the exempt team is told apart from the matches, with the score it gets', () => {
    const { tournament, teams, matches } = contextOf(drawn(rulesOf('petanca'), 7, seeded(2)));
    const rounds = roundsOf(matches, teams, tournament);
    expect(rounds).toHaveLength(5);
    for (const round of rounds) {
      expect([round.matches.length, round.exempt.length, round.resting.length]).toEqual([3, 1, 0]);
      expect(exemptText(tournament, round)).toBe(`Isento nesta jornada (conta como 13–7): ${round.exempt[0].name}.`);
    }
    expect(roundSheetsHtml(contextOf(drawn(rulesOf('petanca'), 7, seeded(2)))).match(/Isento nesta jornada/g)).toHaveLength(5);
  });

  it('names each round inside a sentence', () => {
    expect(['3.ª jornada', 'Meias-finais', 'Quartos de final', 'Final', 'Séries · Barragem', 'Consolação · Final'].map(ofRound))
      .toEqual(['da 3.ª jornada', 'das meias-finais', 'dos quartos de final', 'da final', 'das barragens', 'da consolação']);
  });

  it('only a draw nobody played can be repeated', () => {
    const state = drawn(rulesOf('petanca'), 8, seeded(4));
    const undo = () => { const c = contextOf(state); return undoableDraw(c.tournament, c.teams, c.matches); };
    playFirstStage(state);
    startKnockout(state, seeded(1));
    expect(undo()).toBe('Fase final');
    playFirstStage(state);
    expect(undo()).toBeNull();
    drawKnockoutRound(state, seeded(1));
    expect(undo()).toBe('Meias-finais');
  });

  it('warns about teams level across the last place that goes through', () => {
    const state = drawn(rulesOf('petanca', { roundCount: 2, qualifiers: 2, scoring: { ...rulesOf('petanca').scoring, tieBreaks: ['diff'] } }), 4, seeded(1), { random: false });
    const wins = new Map<string, number>();
    for (const round of [1, 2]) for (const m of state.matches.filter((x) => x.round === round)) {
      const [a, b] = [m.teamA as string, m.teamB as string];
      const winner = (wins.get(a) ?? 0) <= (wins.get(b) ?? 0) ? a : b;
      wins.set(winner, (wins.get(winner) ?? 0) + 1);
      Object.assign(m, { status: 'played', winner, scoreA: winner === a ? 13 : 5, scoreB: winner === a ? 5 : 13 });
    }
    // Everyone won once and lost once, by the same score
    expect([...wins.values()]).toEqual([1, 1, 1, 1]);
    const { tournament, teams, matches } = contextOf(state);
    expect(cutoffTies(tournament, teams, matches)).toHaveLength(1);
  });

  it('long lists are split between slides of the screen', () => {
    expect(pages(8, 8)).toEqual([[0, 8]]);
    // Never a slide for one leftover team
    expect(pages(9, 8)).toEqual([[0, 5], [5, 9]]);
    expect(pages(20, 8)).toEqual([[0, 7], [7, 14], [14, 20]]);
    expect(pages(0, 8)).toEqual([[0, 0]]);
  });
});

describe('the final places and the table before them', () => {
  it('are two different lists once a bracket decided the tournament', () => {
    const state = playAll(drawn(rulesOf('petanca', { qualifiers: 4 }), 9, seeded(3)), seeded(4));
    const running = contextOf(state);
    const { tournament, teams, matches } = contextOf(state, 'finished');
    expect(finalTable(running.tournament, teams, matches)).toEqual([]);
    const places = finalTable(tournament, teams, matches);
    expect(places).toHaveLength(9);
    expect(places.filter((p) => p.place <= 3)).toEqual(podium(tournament, teams, matches));
    expect(tableTitle(tournament, matches)).toBe('Classificação das jornadas');
    const html = standingsHtml(contextOf(state, 'finished'), 'agora');
    expect(html.indexOf('<caption>Classificação final')).toBeGreaterThan(0);
    expect(html.indexOf('<caption>Classificação das jornadas')).toBeGreaterThan(html.indexOf('<caption>Classificação final'));
  });

  it('are one and the same where the table is the last word', () => {
    const { tournament, teams, matches } = contextOf(playAll(drawn(rulesOf('sueca'), 6, seeded(3)), seeded(4)), 'finished', 'sueca');
    expect(finalTable(tournament, teams, matches)).toEqual([]);
    expect(tableTitle(tournament, matches)).toBe('Classificação');
  });
});

describe('certificates', () => {
  const finished = contextOf(playAll(drawn(rulesOf('petanca', { consolation: true, qualifiers: 4 }), 12, seeded(6)), seeded(7)), 'finished');

  it('participation: one per team or one per player, without the teams that left', () => {
    const [gone, ...others] = finished.teams;
    const ctx = { ...finished, teams: [{ ...gone, withdrawn: true }, ...others] };
    expect(certificatesFor(ctx, { kind: 'participation', per: 'team' })).toHaveLength(11);
    const players = certificatesFor(ctx, { kind: 'participation', per: 'player' });
    expect(players).toHaveLength(22);
    expect(players[0]).toMatchObject({ name: `Ana ${others[0]._id}`, detail: expect.stringContaining('Equipa') });
  });

  it('podium: the first three places, and those of the consolation', () => {
    const list = certificatesFor(finished, { kind: 'podium', per: 'team' });
    // Without a 3rd place match there, both semi-finalists of the consolation are 3rd
    expect(list.map((c) => `${c.side ?? 'principal'} ${c.place}`)).toEqual(['principal 1', 'principal 2', 'principal 3', 'consolation 1', 'consolation 2', 'consolation 3', 'consolation 3']);
    expect(certificatesHtml(finished, { kind: 'podium', per: 'team' })).toContain('1.º lugar da consolação');
    expect(list[0].name).toBe(podium(finished.tournament, finished.teams, finished.matches)[0]?.team.name);
    expect(list[3].name).toBe(sideResults(finished.teams, finished.matches)[0].places[0].team.name);
  });

  it('carry the year when the date is known', () => {
    const print = (ctx: PrintContext) => certificatesHtml(ctx, { kind: 'participation', per: 'team' });
    expect(print({ ...finished, date: '2026-06-06T09:00', location: 'Sede' })).toContain('6 de junho de 2026 · Sede');
    expect(print(finished)).toContain(finished.when);
  });

  it('there is no podium to print before the end', () => {
    const running = contextOf(drawn(rulesOf('petanca'), 8, seeded(1)));
    expect(certificatesFor(running, { kind: 'podium', per: 'team' })).toEqual([]);
  });

  it('an individual player is not named twice, and names are escaped', () => {
    const solo = { ...finished, teams: [{ _id: 'A', code: 'A', name: 'Rui <b>', players: ['Rui <b>'], club: 'Clube & Amigos' }] };
    expect(certificatesFor(solo, { kind: 'participation', per: 'player' })).toEqual([{ name: 'Rui <b>', detail: 'Clube & Amigos' }]);
    const html = certificatesHtml(solo, { kind: 'participation', per: 'player' });
    expect(html).toContain('Rui &lt;b&gt;');
    expect(html).toContain('Clube &amp; Amigos');
  });
});

describe('names on the public page', () => {
  it('a team called after its player, or made from first names, shows only its letter while players are hidden', () => {
    const solo = { name: 'rui  costa', players: ['Rui Costa'], code: 'C' };
    const pair = { name: 'Ana & Rui', players: ['Ana Lopes', 'Rui Costa'], code: 'D' };
    expect([solo, pair].map((t) => publicTeamName(t, false))).toEqual(['Equipa C', 'Equipa D']);
    expect(publicTeamName(solo, true)).toBe('rui  costa');
    expect(publicTeamName({ ...pair, name: 'Os Ases' }, false)).toBe('Os Ases');
  });
});

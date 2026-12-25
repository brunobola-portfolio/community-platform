import { describe, expect, it } from 'vitest';
import { drawFinalIfReady, drawKnockoutRound, drawSideBracket, startKnockout } from '../convex/lib/tournament/draw';
import { clearResult, recordResult, setVoid } from '../convex/lib/tournament/engine';
import { copyState, isPending, type MatchState, type TournamentState } from '../convex/lib/tournament/model';
import { phaseOf } from '../convex/lib/tournament/phase';
import { tournamentTables } from '../convex/lib/tournament/tables';
import { setWithdrawn } from '../convex/lib/tournament/withdrawal';
import { roundsOf, type ViewTeam } from '../utils/tournamentView';
import { names, ordered, playAll, rulesOf, seeded, win, drawn } from './support/tournamentSim';

const at = (state: TournamentState, stage: string, round: number, slot = 0) => state.matches.find((m) => m.stage === stage && m.round === round && m.slot === slot && !m.thirdPlace) as MatchState;
const between = (state: TournamentState, a: string, b: string) => state.matches.find((m) => (m.teamA === a && m.teamB === b) || (m.teamA === b && m.teamB === a)) as MatchState;
const winAll = (state: TournamentState) => { for (const m of state.matches.filter((x) => isPending(x) && x.teamA && x.teamB)) if (isPending(m)) win(state, m); };
/** What a mistaken "Desistiu" must leave untouched once it is taken back. */
const shape = (state: TournamentState) => state.matches.map(({ _id, teamA, teamB, status, winner, scoreA, scoreB }) => ({ _id, teamA, teamB, status, winner, scoreA, scoreB }));

describe('a mistaken «Desistiu» in a bracket', () => {
  it.each([['petanca-eliminatoria', {}], ['snooker', { format: 'knockout' as const, thirdPlace: true }], ['petanca-eliminatoria', { redraw: true }]])('%s %o: comes back as if nothing had happened', (preset, extra) => {
    const state = ordered(preset, 8, extra);
    const before = shape(state);
    setWithdrawn(state, 'A', true);
    expect(at(state, 'knockout', 1)).toMatchObject({ status: 'void', winner: 'H' });
    setWithdrawn(state, 'A', false);
    expect(shape(state)).toEqual(before);
  });

  it('goes back through several walkovers, and is refused once somebody played after them', () => {
    const state = ordered('petanca-eliminatoria', 8, { consolation: false });
    setWithdrawn(state, 'E', true);
    win(state, at(state, 'knockout', 1, 0));
    // D passed without playing and now leaves too: A is in the final
    setWithdrawn(state, 'D', true);
    expect(at(state, 'knockout', 3).teamA).toBe('A');
    const early = copyState(state);
    setWithdrawn(early, 'D', false);
    expect(at(early, 'knockout', 2)).toMatchObject({ status: 'scheduled', teamA: 'A', teamB: 'D' });
    setWithdrawn(early, 'E', false);
    expect(at(early, 'knockout', 1, 1)).toMatchObject({ status: 'scheduled', winner: undefined });
    expect(at(early, 'knockout', 2).teamB).toBeUndefined();

    winAll(state); winAll(state); winAll(state);
    expect(at(state, 'knockout', 3).status).toBe('played');
    expect(() => setWithdrawn(state, 'D', false)).toThrow(/Anule primeiro esse resultado/);
  });

  it('with a new draw every round, takes the next draw back only while nobody played it', () => {
    const state = ordered('petanca-eliminatoria', 8, { redraw: true, consolation: false });
    setWithdrawn(state, 'A', true);
    winAll(state);
    drawKnockoutRound(state, seeded(1));
    const played = copyState(state);
    expect(setWithdrawn(state, 'A', false).undone).toBe(true);
    expect(state.matches.some((m) => m.round === 2)).toBe(false);
    expect(at(state, 'knockout', 1).status).toBe('scheduled');
    win(played, at(played, 'knockout', 2));
    expect(() => setWithdrawn(played, 'A', false)).toThrow(/Anule primeiro esse resultado/);
  });

  it('takes a consolation nobody played back with it', () => {
    const state = ordered('petanca-eliminatoria', 8);
    setWithdrawn(state, 'A', true);
    winAll(state);
    drawSideBracket(state, 'consolation', seeded(1));
    expect(setWithdrawn(state, 'A', false).undone).toBe(true);
    expect(state.matches.some((m) => m.stage === 'consolation')).toBe(false);
  });

  it('in the final stage of rounds, without touching the table it came from', () => {
    for (const redraw of [true, false]) {
      const state = ordered('petanca', 11, { redraw });
      winAll(state);
      startKnockout(state, seeded(1));
      const before = shape(state);
      const gone = at(state, 'knockout', 1).teamA as string;
      setWithdrawn(state, gone, true);
      expect(shape(state).filter((m) => m._id.includes('league'))).toEqual(before.filter((m) => m._id.includes('league')));
      setWithdrawn(state, gone, false);
      expect(shape(state)).toEqual(before);
    }
  });

  it('a team that left before the final stage was made stays out; one that had not qualified may return', () => {
    const left = ordered('petanca', 11);
    setWithdrawn(left, 'A', true);
    winAll(left);
    startKnockout(left, seeded(1));
    expect(() => setWithdrawn(left, 'A', false)).toThrow(/gerada sem esta equipa/);

    // It played everything and would be through: it cannot appear now either
    const late = ordered('petanca', 11);
    winAll(late);
    const [first] = tournamentTables(late.rules, late.teams, late.matches)[0].rows;
    setWithdrawn(late, first.teamId, true);
    startKnockout(late, seeded(1));
    expect(() => setWithdrawn(late, first.teamId, false)).toThrow(/gerada sem esta equipa/);

    const out = ordered('petanca', 11);
    winAll(out);
    const last = tournamentTables(out.rules, out.teams, out.matches)[0].rows[10].teamId;
    startKnockout(out, seeded(1));
    const before = shape(out);
    setWithdrawn(out, last, true);
    setWithdrawn(out, last, false);
    expect(shape(out)).toEqual(before);
    expect(out.teams.find((t) => t._id === last)?.withdrawn).toBeUndefined();
  });

  it('leaving and returning at any moment never blocks the tournament', () => {
    const FORMATS = [rulesOf('petanca', { consolation: true }), rulesOf('petanca', { redraw: false }), rulesOf('petanca-suico', { qualifiers: 4 }), rulesOf('petanca-grupos', { consolation: true }), rulesOf('petanca-eliminatoria'), rulesOf('petanca-eliminatoria', { redraw: true, thirdPlace: true }), rulesOf('futsal'), rulesOf('snooker')];
    for (const rules of FORMATS) for (const n of [6, 9, 13]) {
      const random = seeded(n);
      let back = 0;
      const state = drawn(rules, n, random);
      playAll(state, random, { leave: 0.15, onStep: (now) => {
        const gone = now.teams.find((t) => t.withdrawn);
        if (!gone || random() > 0.3) return;
        // The server works on a copy too: a refusal changes nothing
        const copy = copyState(now);
        try { setWithdrawn(copy, gone._id, false); drawFinalIfReady(copy, random); } catch { return; }
        back++;
        Object.assign(now, copy);
      } });
      expect(phaseOf(state).canFinish).toBe(true);
      if (n === 13) expect(back).toBeGreaterThan(0);
    }
  });
});

describe('matches the board said will not be played', () => {
  it.each(['petanca', 'sueca', 'futsal'])('%s: «Voltou» leaves them alone, and reopens only the others', (preset) => {
    const state = ordered(preset, 6, preset === 'futsal' ? { groupCount: 1 } : {});
    const skipped = state.matches.find((m) => m.teamA === 'A' || m.teamB === 'A') as MatchState;
    setVoid(state, skipped._id, true);
    setWithdrawn(state, 'A', true);
    setWithdrawn(state, 'A', false);
    expect([skipped.status, skipped.winner]).toEqual(['void', undefined]);
    expect(state.matches.filter((m) => m.status === 'void')).toHaveLength(1);
    setVoid(state, skipped._id, false);
    expect(skipped).toMatchObject({ status: 'scheduled', skipped: undefined });
  });
});

describe('exempt rounds of a team that left', () => {
  const view = (state: TournamentState) => roundsOf(state.matches, state.teams.map((t): ViewTeam => ({ ...t, code: t._id, players: [] })), state.rules);

  it('no longer wins the rounds still to come, and has them again on return', () => {
    const state = ordered('petanca', 7);
    const byeOf = (round: number) => state.matches.find((m) => m.round === round && !m.teamB) as MatchState;
    winAll({ ...state, matches: state.matches.filter((m) => m.round === 1) });
    const [past, future] = [byeOf(1), byeOf(4)];
    setWithdrawn(state, past.teamA as string, true);
    expect(past).toMatchObject({ status: 'bye', scoreA: 13, scoreB: 7 });
    const gone = future.teamA as string;
    setWithdrawn(state, gone, true);
    expect(future).toMatchObject({ status: 'void', winner: undefined, scoreA: undefined });
    expect(tournamentTables(state.rules, state.teams, state.matches)[0].rows.find((r) => r.teamId === gone)?.byes).toBe(0);
    // It is not a match either: nothing to show on the sheet of that round
    expect(view(state)[3].exempt).toEqual([]);
    expect(view(state)[3].matches.every((m) => m.teamA && m.teamB)).toBe(true);
    setWithdrawn(state, gone, false);
    expect(future).toMatchObject({ status: 'bye', winner: gone, scoreA: 13, scoreB: 7 });
  });

  it('is not kept because others were quicker: the round began on a free court while the team still owed an earlier match', () => {
    const state = ordered('petanca', 7);
    const bye = state.matches.find((m) => m.round === 3 && !m.teamB) as MatchState;
    const gone = bye.teamA as string;
    const own = state.matches.filter((m) => m.round < 3 && (m.teamA === gone || m.teamB === gone));
    const others = state.matches.filter((m) => m.round < 3 && m.teamB && !own.includes(m));
    for (const m of [...others, own[0], state.matches.find((x) => x.round === 3 && x.teamB) as MatchState]) win(state, m);
    // The team never got to its second match, so it was not there for its third round either
    setWithdrawn(state, gone, true);
    expect(own[0].status).toBe('played');
    expect(own[1]).toMatchObject({ status: 'void', winner: own[1].teamA === gone ? own[1].teamB : own[1].teamA });
    expect(bye).toMatchObject({ status: 'void', winner: undefined });
    setWithdrawn(state, gone, false);
    expect(own[1]).toMatchObject({ status: 'scheduled', winner: undefined });
    expect(bye).toMatchObject({ status: 'bye', winner: gone });
  });

  it('stays won when the team left after playing everything before it', () => {
    const state = ordered('petanca', 7);
    const bye = state.matches.find((m) => m.round === 3 && !m.teamB) as MatchState;
    for (const m of state.matches.filter((x) => x.round <= 3 && x.teamB)) win(state, m);
    setWithdrawn(state, bye.teamA as string, true);
    expect(bye).toMatchObject({ status: 'bye', winner: bye.teamA });
  });
});

describe('the consolation of a straight knockout', () => {
  it('does not wait a round because of one walkover', () => {
    const state = ordered('petanca-eliminatoria', 16);
    setWithdrawn(state, 'A', true);
    for (const m of state.matches.filter((x) => x.round === 1 && isPending(x))) win(state, m);
    expect(phaseOf(state).draws).toEqual([{ kind: 'consolation', teams: 7, label: 'consolação' }]);
    expect(drawSideBracket(state, 'consolation', seeded(1))).toBe(7);
  });

  it('is refused when the tournament has none, or before the losers are known', () => {
    const off = ordered('petanca-eliminatoria', 8, { consolation: false });
    winAll(off);
    expect(() => drawSideBracket(off, 'consolation', seeded(1))).toThrow(/não tem consolação/);
    expect(() => drawSideBracket(ordered('petanca-eliminatoria', 8), 'consolation', seeded(1))).toThrow(/Ainda não se sabe/);
  });
});

describe('a correction after a return', () => {
  it('works like any other', () => {
    const state = ordered('petanca-eliminatoria', 8, { consolation: false });
    setWithdrawn(state, 'A', true);
    setWithdrawn(state, 'A', false);
    const first = between(state, 'A', 'H');
    recordResult(state, first._id, { scoreA: 13, scoreB: 4 });
    clearResult(state, first._id);
    expect(at(state, 'knockout', 2).teamA).toBeUndefined();
    expect(names(8)).toContain(first.teamB);
  });
});

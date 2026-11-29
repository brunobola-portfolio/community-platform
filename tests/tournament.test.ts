import { describe, expect, it } from 'vitest';
import { assignTables, groupsError, nextFreeCode, roundRobin, roundRobinMatchCount, shuffle, splitIntoGroups, teamCode } from '../convex/lib/tournament/schedule';
import { autoTeamName, isAutoName } from '../convex/lib/tournament/teamNames';
import { buildBracket, nextPosition, roundName, seedFromGroups, seedOrder } from '../convex/lib/tournament/bracket';
import { computeStandings } from '../convex/lib/tournament/standings';
import { complementScore, findPreset, presetForModality, resultError, resultSide, validateScoring, type ScoringRules } from '../convex/lib/tournament/rules';
import { playerKey, publicPhase, teamWarnings, type ViewTeam } from '../utils/tournamentView';

const ids = (n: number) => Array.from({ length: n }, (_, i) => teamCode(i));
const pairKey = (a: string, b: string) => [a, b].sort().join('-');

describe('round robin', () => {
  it.each([2, 3, 4, 7, 10, 12])('%i teams: every pair meets exactly once, nobody plays twice in a round', (n) => {
    const rounds = roundRobin(ids(n));
    expect(rounds).toHaveLength(n % 2 === 0 ? n - 1 : n);
    const seen = new Map<string, number>();
    for (const round of rounds) {
      const inRound = round.pairs.flatMap(p => [p.a, p.b]);
      expect(new Set(inRound).size).toBe(inRound.length);
      if (n % 2 === 1) expect(round.rest).toBeDefined();
      for (const p of round.pairs) seen.set(pairKey(p.a, p.b), (seen.get(pairKey(p.a, p.b)) ?? 0) + 1);
    }
    expect(seen.size).toBe((n * (n - 1)) / 2);
    expect([...seen.values()].every(v => v === 1)).toBe(true);
  });

  it('odd groups keep every round (the old app lost one)', () => {
    const rounds = roundRobin(ids(3));
    expect(rounds.flatMap(r => r.pairs)).toHaveLength(3);
    expect(new Set(rounds.map(r => r.rest)).size).toBe(3);
  });

  it('a second leg replays every pair with sides swapped', () => {
    const rounds = roundRobin(ids(4), 2);
    expect(rounds).toHaveLength(6);
    expect(rounds[3].pairs[0]).toEqual({ a: rounds[0].pairs[0].b, b: rounds[0].pairs[0].a });
  });

  it('balances sides for the fixed team', () => {
    const rounds = roundRobin(ids(6));
    const homeA = rounds.filter(r => r.pairs.some(p => p.a === 'A')).length;
    expect(homeA).toBeGreaterThanOrEqual(2);
    expect(homeA).toBeLessThanOrEqual(3);
  });
});

describe('draw helpers', () => {
  it('shuffle keeps every team', () => {
    let seed = 7;
    const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    expect(shuffle(ids(10), random).sort()).toEqual(ids(10));
  });

  it('codes go A…Z, AA and reuse gaps', () => {
    expect([teamCode(0), teamCode(25), teamCode(26), teamCode(27)]).toEqual(['A', 'Z', 'AA', 'AB']);
    expect(nextFreeCode(['A', 'B', 'D'])).toBe('C');
  });

  it('groups differ by one team at most, snake order spreads seeds', () => {
    const groups = splitIntoGroups(ids(10), 3);
    expect(groups.map(g => g.length).sort()).toEqual([3, 3, 4]);
    expect(groups[0][0]).toBe('A');
    expect(groups[2][1]).toBe('D');
  });

  it('refuses impossible group setups', () => {
    expect(groupsError(5, 3, 1)).toMatch(/pelo menos 6/);
    expect(groupsError(8, 2, 5)).toMatch(/entre 1 e 4/);
    expect(groupsError(8, 2, 2)).toBeNull();
  });

  it('counts round-robin matches before drawing, per group and leg', () => {
    expect(roundRobinMatchCount(10, 1, 1)).toBe(45);
    expect(roundRobinMatchCount(9, 2, 1)).toBe(10 + 6);
    expect(roundRobinMatchCount(4, 1, 2)).toBe(12);
  });

  it('names unnamed teams from first names and recognises those names later', () => {
    expect(autoTeamName(['Ana Silva', 'Rui Costa'], 'C')).toBe('Ana & Rui');
    expect(autoTeamName([], 'C')).toBe('Equipa C');
    expect(isAutoName('Ana & Rui', ['Ana Silva', 'Rui Costa'], 'C')).toBe(true);
    expect(isAutoName('Os Ases', ['Ana Silva', 'Rui Costa'], 'C')).toBe(false);
  });

  it('tables wrap when the venue has fewer than the matches', () => {
    expect(assignTables(5, 3)).toEqual([1, 2, 3, 1, 2]);
    expect(assignTables(3, undefined)).toEqual([1, 2, 3]);
  });
});

describe('knockout bracket', () => {
  it('seeds 1 and 2 on opposite halves', () => {
    expect(seedOrder(8)).toEqual([1, 8, 4, 5, 2, 7, 3, 6]);
  });

  it('gives byes to the top seeds and moves them on', () => {
    const matches = buildBracket(ids(6), false);
    const first = matches.filter(m => m.round === 1);
    expect(first.filter(m => m.bye)).toHaveLength(2);
    expect(first.find(m => m.bye && (m.teamA === 'A' || m.teamB === 'A'))).toBeDefined();
    const semis = matches.filter(m => m.round === 2);
    expect(semis.flatMap(m => [m.teamA, m.teamB]).filter(Boolean).sort()).toEqual(['A', 'B']);
    expect(matches.filter(m => m.round === 3)).toHaveLength(1);
  });

  it('adds the 3rd place match only when asked and when two semi-finals can lose', () => {
    expect(buildBracket(ids(4), true).filter(m => m.thirdPlace)).toHaveLength(1);
    expect(buildBracket(ids(4), false).filter(m => m.thirdPlace)).toHaveLength(0);
    expect(buildBracket(ids(3), true).filter(m => m.thirdPlace)).toHaveLength(0);
    expect(buildBracket(ids(5), true).filter(m => m.thirdPlace)).toHaveLength(1);
  });

  it('winner of an even slot goes to side A', () => {
    expect(nextPosition(1, 2, 3)).toEqual({ round: 2, slot: 1, side: 'A' });
    expect(nextPosition(3, 0, 3)).toBeNull();
    expect(roundName(3, 3)).toBe('Final');
    expect(roundName(2, 3)).toBe('Meias-finais');
  });

  it('group winners never meet their own runner-up in the first knockout round', () => {
    const tables = [['A1', 'A2', 'A3'], ['B1', 'B2', 'B3'], ['C1', 'C2', 'C3']];
    const seeded = seedFromGroups(tables, 2);
    const first = buildBracket(seeded, false).filter(m => m.round === 1 && m.teamA && m.teamB);
    for (const m of first) expect(m.teamA?.[0]).not.toBe(m.teamB?.[0]);
    expect(seedFromGroups([['A1', 'A2'], ['B1', 'B2']], 2)).toEqual(['A1', 'B1', 'A2', 'B2']);
  });
});

const sueca = findPreset('sueca').scoring;
const league: ScoringRules = { rankBy: 'points', winPoints: 3, drawPoints: 1, lossPoints: 0, allowDraws: true };
const teams = ['A', 'B', 'C'].map(id => ({ id, name: `Equipa ${id}` }));
const played = (teamA: string, teamB: string, scoreA: number, scoreB: number) => ({ teamA, teamB, scoreA, scoreB, status: 'played' });

describe('standings', () => {
  it('Sueca ranks by points scored, like the 2025 sheet', () => {
    const table = computeStandings(teams, [played('A', 'B', 350, 250), played('C', 'A', 320, 280), played('B', 'C', 400, 200)], sueca);
    expect(table.map(r => r.teamId)).toEqual(['B', 'A', 'C']);
    expect(table[0]).toMatchObject({ played: 2, won: 1, lost: 1, scored: 650, conceded: 550, diff: 100, points: 650, rank: 1 });
  });

  it('league points: 3 for a win, 1 for a draw; ignores pending and void matches', () => {
    const table = computeStandings(teams, [played('A', 'B', 2, 2), played('A', 'C', 3, 0), { teamA: 'B', teamB: 'C', status: 'scheduled' }, { teamA: 'B', teamB: 'C', scoreA: 9, scoreB: 0, status: 'void' }], league);
    expect(table[0]).toMatchObject({ teamId: 'A', points: 4, played: 2 });
    expect(table.find(r => r.teamId === 'C')?.played).toBe(1);
  });

  it('head-to-head breaks a tie, then teams level on everything share the place', () => {
    const four = [...teams, { id: 'D', name: 'Equipa D' }];
    const h2h = computeStandings(four, [played('A', 'B', 1, 0), played('C', 'D', 1, 0), played('B', 'C', 1, 0), played('D', 'A', 1, 0)], league);
    expect(h2h.map(r => r.rank)).toEqual([1, 1, 1, 1]);
    // A and B level on points, difference, goals and wins; A won their game
    const decided = computeStandings(four, [played('A', 'B', 1, 0), played('C', 'A', 1, 0), played('B', 'D', 1, 0)], league);
    expect(decided.map(r => r.teamId)).toEqual(['C', 'A', 'B', 'D']);
    expect(decided.map(r => r.rank)).toEqual([1, 2, 3, 4]);
  });

  it('league points: head-to-head comes before goal difference', () => {
    const four = [...teams, { id: 'D', name: 'Equipa D' }];
    // A and B both 3 points; B has the better difference, but A won their game
    const table = computeStandings(four, [played('A', 'B', 1, 0), played('C', 'A', 1, 0), played('B', 'D', 5, 0), played('C', 'D', 0, 0)], league);
    expect(table.findIndex(r => r.teamId === 'A')).toBeLessThan(table.findIndex(r => r.teamId === 'B'));
  });

  it('withdrawn teams drop to the bottom', () => {
    const table = computeStandings([{ ...teams[0], withdrawn: true }, teams[1], teams[2]], [played('A', 'B', 500, 100)], sueca);
    expect(table[2].teamId).toBe('A');
  });
});

describe('result rules', () => {
  it('Sueca results add up to games × 120 and the other side fills itself', () => {
    expect(sueca.fixedTotal).toBe(600);
    expect(complementScore(sueca, 87)).toBe(513);
    expect(complementScore(sueca, 601)).toBeNull();
    expect(resultError(sueca, { scoreA: 1200, scoreB: 0 }, false)).toMatch(/no máximo 600/);
    expect(resultError(sueca, { scoreA: 300, scoreB: 200 }, false)).toMatch(/somar 600/);
    expect(resultError(sueca, { scoreA: -10, scoreB: 610 }, false)).toMatch(/negativos/);
    expect(resultError(sueca, { scoreA: 300, scoreB: 300 }, false)).toBeNull();
  });

  it('a level knockout match needs a winner', () => {
    expect(resultError(league, { scoreA: 1, scoreB: 1 }, true)).toMatch(/quem passa/);
    expect(resultError(league, { scoreA: 1, scoreB: 1, winner: 'B' }, true)).toBeNull();
    expect(resultSide({ scoreA: 1, scoreB: 1, winner: 'B' })).toBe('B');
  });

  it('decimals and draws where none exist are refused', () => {
    expect(resultError(league, { scoreA: 1.5, scoreB: 0 }, false)).toMatch(/inteiros/);
    expect(resultError({ ...league, allowDraws: false }, { scoreA: 0, scoreB: 0 }, false)).toMatch(/não tem empates/);
  });

  it('scoring settings must make sense', () => {
    expect(validateScoring({ ...league, winPoints: 0, drawPoints: 1 })).toMatch(/menos/);
    expect(validateScoring({ ...league, fixedTotal: 0 })).toMatch(/inteiro positivo/);
    expect(validateScoring(sueca)).toBeNull();
  });

  it('finds the preset from the event modality', () => {
    expect(presetForModality('Sueca').id).toBe('sueca');
    expect(presetForModality('Torneio de Chinquilho').id).toBe('chinquilho');
    expect(presetForModality('Xadrez').id).toBe('outro');
  });
});

describe('public phase', () => {
  it('stays off "live" until the first result after a draw made in advance', () => {
    expect(publicPhase('setup', 0)).toBe('setup');
    expect(publicPhase('running', 0)).toBe('drawn');
    expect(publicPhase('running', 1)).toBe('live');
    expect(publicPhase('finished', 55)).toBe('finished');
  });
});

describe('teamWarnings', () => {
    const team = (code: string, players: string[], extra: Partial<ViewTeam> = {}): ViewTeam => ({ _id: code, code, name: `Equipa ${code}`, players, ...extra });

    it('treats case, spacing and accents as the same person', () => {
        expect(playerKey('  Âna   SILVA ')).toBe('ana silva');
    });

    it('finds a player written down in two teams', () => {
        const { shared } = teamWarnings([team('A', ['Ana Silva', 'Rui Costa']), team('B', ['ana silva', 'Zé Pires']), team('C', ['Maria'])]);
        expect(shared).toEqual([{ name: 'Ana Silva', codes: ['A', 'B'] }]);
    });

    it('ignores withdrawn teams and repeats inside one team', () => {
        const { shared } = teamWarnings([team('A', ['Ana', 'Ana']), team('B', ['Ana'], { withdrawn: true })]);
        expect(shared).toEqual([]);
    });

    it('lists teams whose registration was cancelled or removed', () => {
        const { gone } = teamWarnings([team('A', ['X'], { registrationGone: 'cancelled' }), team('B', ['Y']), team('C', ['Z'], { registrationGone: 'removed', withdrawn: true })]);
        expect(gone.map(t => t.code)).toEqual(['A']);
    });
});

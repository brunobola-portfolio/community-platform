import { describe, expect, it } from 'vitest';
import { finalPlacings } from '../convex/lib/tournament/placings';
import { findPreset } from '../convex/lib/tournament/rules';
import {
    DEFAULT_PARTICIPATION, DEFAULT_RANKING_POINTS, computeRanking, pointsForPlace, rankingRules, rankingRulesError, seasonOf, teamsWithoutPlayers,
    type RankingTournament,
} from '../convex/lib/clubs/ranking';
import { looksLikeSamePerson, similarNames } from '../convex/lib/clubs/similarNames';

const RULES = rankingRules({});

/** Teams in finishing order; each entry is the players of one team. */
const played = (date: string, ...teams: string[][]): RankingTournament => ({
    date,
    teams: teams.map((players, i) => ({ _id: `${date}-${i}`, players })),
    placings: teams.map((_, i) => ({ teamId: `${date}-${i}`, place: i + 1 })),
});

const line = (rows: ReturnType<typeof computeRanking>) => rows.map((r) => `${r.rank} ${r.name} ${r.points}`);

describe('season', () => {
    it('is the calendar year of the event, as written on the poster', () => {
        expect(seasonOf('2026-01-01T00:30')).toBe(2026);
        expect(seasonOf('2026-12-31T23:30:00')).toBe(2026);
        expect(seasonOf('em breve')).toBeNull();
    });
});

describe('points', () => {
    it('falls back to the usual points until the board writes its own', () => {
        expect(RULES).toEqual({ points: DEFAULT_RANKING_POINTS, participation: DEFAULT_PARTICIPATION });
        expect(rankingRules({ rankingPoints: [], rankingParticipation: 0 })).toEqual({ points: DEFAULT_RANKING_POINTS, participation: 0 });
        expect(rankingRules({ rankingPoints: [5, 3] }).points).toEqual([5, 3]);
    });

    it('gives the participation to whoever finishes below the last scoring place', () => {
        const rules = { points: [5, 3], participation: 1 };
        expect([1, 2, 3, 40].map((place) => pointsForPlace(place, rules))).toEqual([5, 3, 1, 1]);
    });

    it('refuses points that would confuse the table', () => {
        expect(rankingRulesError(RULES)).toBeNull();
        expect(rankingRulesError({ points: [], participation: 0 })).toMatch(/1\.º lugar/);
        expect(rankingRulesError({ points: [5, 8], participation: 0 })).toMatch(/lugar acima/);
        expect(rankingRulesError({ points: [5, 2.5], participation: 0 })).toMatch(/inteiros/);
        expect(rankingRulesError({ points: [5, 3], participation: 4 })).toMatch(/participação/i);
        expect(rankingRulesError({ points: Array(33).fill(1), participation: 0 })).toMatch(/32/);
    });
});

describe('computeRanking', () => {
    it('adds the points of every tournament to each player of the team', () => {
        const rows = computeRanking([
            played('2026-03-01T15:00', ['Ana', 'Rui'], ['Eva', 'Ivo']),
            played('2026-04-01T15:00', ['Eva', 'Rui'], ['Ana', 'Ivo']),
        ], RULES);
        expect(line(rows)).toEqual(['1 Rui 20', '2 Ana 18', '2 Eva 18', '4 Ivo 16']);
        expect(rows[0]).toMatchObject({ titles: 2, played: 2, bestPlace: 1 });
        expect(rows[3]).toMatchObject({ titles: 0, played: 2, bestPlace: 2 });
    });

    it('reads one person through accents, case and spaces, and shows the latest spelling', () => {
        const rows = computeRanking([
            played('2026-04-01T15:00', ['João  Dias']),
            played('2026-03-01T15:00', ['joao dias']),
        ], RULES);
        expect(line(rows)).toEqual(['1 João Dias 20']);
    });

    it('gives shared places the same points', () => {
        const semis: RankingTournament = {
            date: '2026-03-01',
            teams: ['Ana', 'Rui', 'Eva', 'Ivo'].map((name) => ({ _id: name, players: [name] })),
            placings: [{ teamId: 'Ana', place: 1 }, { teamId: 'Rui', place: 2 }, { teamId: 'Eva', place: 3 }, { teamId: 'Ivo', place: 3 }],
        };
        expect(line(computeRanking([semis], RULES))).toEqual(['1 Ana 10', '2 Rui 8', '3 Eva 6', '3 Ivo 6']);
    });

    it('breaks a tie by titles before the number of tournaments', () => {
        const rules = { points: [4, 2], participation: 0 };
        const rows = computeRanking([
            played('2026-01-01', ['Ana'], ['Rui']),
            played('2026-02-01', ['Eva'], ['Rui']),
        ], rules);
        expect(line(rows)).toEqual(['1 Ana 4', '1 Eva 4', '3 Rui 4']);
    });

    it('then looks at the next best places, and last at who played more', () => {
        const rules = { points: [6, 4, 2], participation: 0 };
        const rows = computeRanking([
            played('2026-01-01', ['X'], ['Ana'], ['Rui']),
            played('2026-02-01', ['X'], ['Y'], ['Rui'], ['Eva']),
            played('2026-03-01', ['X'], ['Eva'], ['Y'], ['Z']),
        ], rules);
        // Ana, Eva and Rui all have 4 points: a 2nd place beats two 3rds, and Eva played one more than Ana
        expect(rows.filter((r) => r.points === 4).map((r) => `${r.rank} ${r.name}`)).toEqual(['3 Eva', '4 Ana', '5 Rui']);
    });

    it('counts someone listed in two teams once, with the better place', () => {
        const rows = computeRanking([played('2026-03-01', ['Ana', 'Rui'], ['Eva', 'Ivo'], ['ana', 'Zé'])], RULES);
        expect(rows.find((r) => r.name === 'Ana')).toMatchObject({ points: 10, played: 1 });
    });

    it('leaves withdrawn teams and teams without a final place out', () => {
        const t = played('2026-03-01', ['Ana'], ['Rui'], ['Eva']);
        t.teams[1].withdrawn = true;
        t.placings = t.placings.slice(0, 2);
        expect(line(computeRanking([t], RULES))).toEqual(['1 Ana 10']);
    });

    it('takes the places straight from a finished tournament', () => {
        const teams = ['Ana', 'Rui', 'Eva'].map((name) => ({ _id: name, name, players: [name] }));
        const match = (teamA: string, teamB: string, scoreA: number, scoreB: number) => ({ _id: `${teamA}-${teamB}`, slot: 0, stage: 'league' as const, round: 1, teamA, teamB, scoreA, scoreB, status: 'played' as const });
        const placings = finalPlacings({ status: 'finished', format: 'league', scoring: findPreset('outro').scoring }, teams, [match('Ana', 'Rui', 13, 5), match('Eva', 'Ana', 2, 13), match('Rui', 'Eva', 13, 4)]);
        expect(line(computeRanking([{ date: '2026-03-01', teams, placings }], RULES))).toEqual(['1 Ana 10', '2 Rui 8', '3 Eva 6']);
    });

    it('is empty without tournaments and warns about teams with no names', () => {
        expect(computeRanking([], RULES)).toEqual([]);
        expect(teamsWithoutPlayers([played('2026-03-01', ['Ana'], [], ['  '])])).toBe(2);
    });
});

describe('similar names', () => {
    it('spots short forms, initials and typos', () => {
        expect(looksLikeSamePerson('Rui Silva', 'Rui Manuel Silva')).toBe(true);
        expect(looksLikeSamePerson('R. Silva', 'Rui Silva')).toBe(true);
        expect(looksLikeSamePerson('Rui', 'Rui Silva')).toBe(true);
        expect(looksLikeSamePerson('Helena Moreira', 'Helena Moreiro')).toBe(true);
    });

    it('leaves different people alone', () => {
        expect(looksLikeSamePerson('Rui Silva', 'Ana Silva')).toBe(false);
        expect(looksLikeSamePerson('Rui Silva', 'Rui Costa')).toBe(false);
        expect(looksLikeSamePerson('Ana', 'Eva')).toBe(false);
        // The ranking already joins these two
        expect(looksLikeSamePerson('João', 'joao')).toBe(false);
    });

    it('never pairs two people who played the same tournament', () => {
        const names = ['Rui Silva', 'Rui M. Silva'];
        expect(similarNames(names, [played('2026-01-01', ['Rui Silva']), played('2026-02-01', ['Rui M. Silva'])])).toEqual([{ a: names[0], b: names[1] }]);
        expect(similarNames(names, [played('2026-01-01', ['Rui Silva'], ['Rui M. Silva'])])).toEqual([]);
    });
});

/**
 * Every draw of a tournament: the first one, the next Swiss round, the final
 * stage, the next knockout round when each is drawn again, the consolation.
 * Pure: it adds matches to the tournament in memory and refuses, in words,
 * what cannot be drawn.
 */

import { bracketSize, buildBracket, knockoutRoundTotal, roundName, seedFromGroups, seedOrder, type BracketMatch } from './bracket';
import { BARRAGE_QUALIFIERS, addBarrageGroups, barrageError, barrageGroups } from './barrage';
import { knockoutConsolationTeams } from './consolation';
import { settleWalkover } from './engine';
import { RuleError, activeTeams, addMatch, isPending, stageOf, type MatchState, type TournamentState } from './model';
import { clubKey, effectiveRounds, historyOf, randomRounds, reduceClashes, sharing, swissOrder, swissRound, type Meeting, type Random } from './pairing';
import { DEFAULT_QUALIFIERS, DEFAULT_ROUNDS, byeScore } from './rules';
import { MAX_MATCHES, assignTables, groupName, groupsError, roundRobin, roundRobinMatchCount, shuffle, splitIntoGroups, type Round } from './schedule';
import { cutoffTie, tournamentTables } from './tables';

export interface DrawOptions {
    /** Shuffle the teams; otherwise they are taken in the order given. */
    random: boolean;
    /** Keep teams of the same club apart in the first round, or in different groups, while possible. */
    avoidSameClub?: boolean;
}

/** Numbered tables for a round, or none yet when courts are handed out as they become free. */
function tablesFor(state: TournamentState, count: number): (number | undefined)[] {
    return state.rules.freeTables ? Array(count).fill(undefined) : assignTables(count, state.rules.tables);
}

function addBracket(state: TournamentState, stage: 'knockout' | 'consolation', bracket: BracketMatch[]) {
    const tables = tablesFor(state, bracket.filter((m) => m.round === 1 && !m.bye).length);
    let next = 0;
    for (const m of bracket) {
        addMatch(state, {
            stage,
            round: m.round,
            // The 3rd place match shares its round with the final
            slot: m.slot,
            table: m.round === 1 && !m.bye ? tables[next++] : undefined,
            teamA: m.teamA,
            teamB: m.teamB,
            winner: m.bye ? m.teamA ?? m.teamB : undefined,
            status: m.bye ? 'bye' : 'scheduled',
            thirdPlace: m.thirdPlace || undefined,
        });
    }
}

/** The whole bracket, or only its first round when the winners are drawn again each time. */
function addKnockout(state: TournamentState, seeded: string[]) {
    const bracket = buildBracket(seeded, Boolean(state.rules.thirdPlace));
    addBracket(state, 'knockout', state.rules.redraw ? bracket.filter((m) => m.round === 1 && !m.thirdPlace) : bracket);
}

function addRounds(state: TournamentState, groups: { name?: string; rounds: Round[] }[]) {
    const total = Math.max(0, ...groups.map((g) => g.rounds.length));
    for (let r = 0; r < total; r++) {
        const pairs = groups.flatMap((g) => (g.rounds[r]?.pairs ?? []).map((p) => ({ ...p, group: g.name })));
        const tables = tablesFor(state, pairs.length);
        pairs.forEach((p, i) => addMatch(state, {
            stage: p.group ? 'group' : 'league', round: r + 1, group: p.group, slot: i, table: tables[i], teamA: p.a, teamB: p.b, status: 'scheduled',
        }));
    }
}

/** The team without an opponent wins the round, with the score of an exempt team, so the table counts it. */
function addExempt(state: TournamentState, round: number, slot: number, team: string | undefined) {
    if (!team) return;
    const { won, lost } = byeScore(state.rules.scoring);
    addMatch(state, { stage: 'league', round, slot, teamA: team, winner: team, scoreA: won, scoreB: lost, status: 'bye' });
}

/** Moves teams of the same club apart in an order that will become a first round, a bracket or groups. */
function apart(state: TournamentState, order: string[], meetings: (order: string[]) => Meeting[]): string[] {
    return reduceClashes(order, meetings, sharing(new Map(state.teams.map((t) => [t._id, clubKey(t.club)]))));
}

const neighbours = (order: string[]): [string, string | undefined][] => order.flatMap((a, i): [string, string | undefined][] => (i % 2 === 0 ? [[a, order[i + 1]]] : []));
const circlePairs = (order: string[]): Meeting[] => {
    const size = order.length + (order.length % 2);
    return Array.from({ length: size / 2 }, (_, i) => [order[i], order[size - 1 - i]]);
};
const bracketPairs = (order: string[]): Meeting[] => {
    const seeds = seedOrder(bracketSize(order.length));
    return Array.from({ length: seeds.length / 2 }, (_, s) => [order[seeds[s * 2] - 1], order[seeds[s * 2 + 1] - 1]]);
};
const within = (groups: string[][]): Meeting[] => groups.flatMap((g) => g.flatMap((a, i) => g.slice(i + 1).map((b): Meeting => [a, b])));

function drawGroups(state: TournamentState, order: string[], options: DrawOptions) {
    const barrage = state.rules.groupMode === 'barrage';
    const groupCount = state.rules.groupCount ?? 2;
    const problem = barrage ? barrageError(order.length) : groupsError(order.length, groupCount, state.rules.qualifiersPerGroup ?? 2);
    if (problem) throw new RuleError(problem);
    const split = (ids: string[]) => (barrage ? barrageGroups(ids) : splitIntoGroups(ids, groupCount));
    const groups = split(options.avoidSameClub ? apart(state, order, (o) => within(split(o))) : order);
    groups.forEach((ids, i) => ids.forEach((id) => {
        const team = state.teams.find((t) => t._id === id);
        if (team) team.group = groupName(i);
    }));
    if (barrage) {
        addBarrageGroups(state, groups);
        for (const round of [1, 2, 3]) {
            const playable = stageOf(state, 'group').filter((m) => m.round === round && m.status !== 'bye');
            const tables = tablesFor(state, playable.length);
            playable.forEach((m, i) => { m.table = tables[i]; });
        }
        return;
    }
    addRounds(state, groups.map((ids, i) => ({ name: groupName(i), rounds: roundRobin(ids, state.rules.legs === 2 ? 2 : 1) })));
}

/** The first draw. `order` is the seed order when it is not random. */
export function drawFirst(state: TournamentState, order: string[], options: DrawOptions, random: Random) {
    if (order.length < 2) throw new RuleError('São precisas pelo menos 2 equipas para sortear os jogos.');
    const { rules } = state;
    const everyoneMeets = rules.format === 'league' || (rules.format === 'groups' && rules.groupMode !== 'barrage');
    if (everyoneMeets) {
        const count = roundRobinMatchCount(order.length, rules.format === 'groups' ? rules.groupCount ?? 2 : 1, rules.legs);
        if (count > MAX_MATCHES) throw new RuleError(`Este sorteio daria ${count} jogos (máximo ${MAX_MATCHES}). Use mais grupos ou uma eliminatória.`);
    }
    const drawn = options.random ? shuffle(order, random) : order;
    const club = { ...options, avoidSameClub: options.random && options.avoidSameClub };
    if (rules.format === 'groups') return drawGroups(state, drawn, club);
    if (rules.format === 'knockout') return addKnockout(state, club.avoidSameClub ? apart(state, drawn, bracketPairs) : drawn);
    if (rules.format === 'rounds' && rules.pairing === 'swiss') return addSwissRound(state, club.avoidSameClub ? apart(state, drawn, neighbours) : drawn, 1);
    const ids = club.avoidSameClub ? apart(state, drawn, circlePairs) : drawn;
    if (rules.format === 'league') return addRounds(state, [{ rounds: roundRobin(ids, rules.legs === 2 ? 2 : 1) }]);
    const rounds = randomRounds(ids, rules.roundCount ?? DEFAULT_ROUNDS);
    addRounds(state, [{ rounds }]);
    rounds.forEach((round, r) => addExempt(state, r + 1, round.pairs.length, round.rest));
}

function addSwissRound(state: TournamentState, order: string[], round: number) {
    const { pairs, bye } = round === 1
        ? { pairs: neighbours(order).flatMap(([a, b]) => (b ? [{ a, b }] : [])), bye: order.length % 2 ? order[order.length - 1] : undefined }
        : swissRound(order, historyOf(stageOf(state, 'league')));
    const tables = tablesFor(state, pairs.length);
    pairs.forEach((p, i) => addMatch(state, { stage: 'league', round, slot: i, table: tables[i], teamA: p.a, teamB: p.b, status: 'scheduled' }));
    addExempt(state, round, pairs.length, bye);
}

/** Rounds of the "rounds" format still to be drawn (only the Swiss system leaves any). */
export function roundsToDraw(state: TournamentState): number {
    if (state.rules.format !== 'rounds' || state.rules.pairing !== 'swiss' || stageOf(state, 'knockout').length) return 0;
    if (activeTeams(state).length < 2) return 0;
    const drawn = Math.max(0, ...stageOf(state, 'league').map((m) => m.round));
    return Math.max(0, effectiveRounds(state.rules.roundCount ?? DEFAULT_ROUNDS, state.teams.length) - drawn);
}

/** The next Swiss round, once the one before is over. */
export function drawNextRound(state: TournamentState, random: Random): number {
    if (state.rules.format !== 'rounds' || state.rules.pairing !== 'swiss') throw new RuleError('Só o sistema suíço sorteia uma jornada de cada vez.');
    if (!roundsToDraw(state)) throw new RuleError('As jornadas previstas já foram todas sorteadas.');
    const pending = stageOf(state, 'league').filter(isPending).length;
    if (pending) throw new RuleError(`Ainda ${pending === 1 ? 'falta 1 jogo' : `faltam ${pending} jogos`} desta jornada. A seguinte sorteia-se pelos resultados.`);
    const round = Math.max(0, ...stageOf(state, 'league').map((m) => m.round)) + 1;
    const [table] = tournamentTables(state.rules, state.teams, state.matches);
    addSwissRound(state, swissOrder(table.rows.filter((r) => !r.withdrawn), random), round);
    return round;
}

export interface KnockoutStart {
    count: number;
    /** Teams level on every criterion across the qualifying line. */
    ties: string[];
    consolation: number;
}

/** Who goes through, best first, and who is left, best first. */
function qualified(state: TournamentState): { through: string[]; rest: string[]; ties: string[] } {
    const tables = tournamentTables(state.rules, state.teams, state.matches).map((t) => ({ ...t, rows: t.rows.filter((r) => !r.withdrawn) }));
    if (state.rules.format === 'rounds') {
        const [{ rows }] = tables;
        const count = state.rules.qualifiers ?? DEFAULT_QUALIFIERS;
        const tie = cutoffTie(rows, count);
        return { through: rows.slice(0, count).map((r) => r.teamId), rest: rows.slice(count).map((r) => r.teamId), ties: tie ? [tie] : [] };
    }
    const perGroup = state.rules.groupMode === 'barrage' ? BARRAGE_QUALIFIERS : state.rules.qualifiersPerGroup ?? 2;
    const ties = tables.flatMap((t) => {
        const tie = state.rules.groupMode === 'barrage' ? null : cutoffTie(t.rows, perGroup);
        return tie ? [`Grupo ${t.group}: ${tie}`] : [];
    });
    const ids = tables.map((t) => t.rows.map((r) => r.teamId));
    const left = ids.map((group) => group.slice(perGroup));
    return { through: seedFromGroups(ids, perGroup), rest: seedFromGroups(left, Math.max(0, ...left.map((g) => g.length))), ties };
}

/** With a new draw every round the first one is drawn too; the best placed still get the byes. */
function drawSeeds(state: TournamentState, through: string[], random: Random): string[] {
    const byes = bracketSize(through.length) - through.length;
    const order = [...through.slice(0, byes), ...shuffle(through.slice(byes), random)];
    if (state.rules.format !== 'groups') return order;
    return reduceClashes(order, bracketPairs, sharing(new Map(state.teams.map((t) => [t._id, t.group]))), byes);
}

/** The first stage is over: the best go to the knockout and, with a consolation, the others to theirs. */
export function startKnockout(state: TournamentState, random: Random): KnockoutStart {
    if (state.rules.format !== 'groups' && state.rules.format !== 'rounds') throw new RuleError('Este torneio não tem fase de grupos.');
    if (stageOf(state, 'knockout').length) throw new RuleError('A fase final já foi gerada.');
    if (state.rules.format === 'rounds' && state.rules.qualifiers === 0) throw new RuleError('Neste torneio decide a classificação: não há fase final.');
    const pending = state.matches.filter(isPending).length;
    const stage = state.rules.format === 'groups' ? 'da fase de grupos' : 'das jornadas';
    if (pending) throw new RuleError(`Ainda ${pending === 1 ? 'falta 1 jogo' : `faltam ${pending} jogos`} ${stage}.`);
    if (roundsToDraw(state)) throw new RuleError('Ainda há jornadas por sortear.');
    const { through, rest, ties } = qualified(state);
    if (through.length < 2) throw new RuleError('Não há equipas apuradas suficientes para a fase final.');
    addKnockout(state, state.rules.redraw ? drawSeeds(state, through, random) : through);
    const consolation = state.rules.consolation && rest.length >= 2 ? rest.length : 0;
    if (consolation) addBracket(state, 'consolation', buildBracket(rest, false));
    return { count: through.length, ties, consolation };
}

/** The knockout round waiting to be drawn, when winners are drawn again each time; null when none is. */
export function knockoutRoundToDraw(state: TournamentState): number | null {
    if (!state.rules.redraw) return null;
    const knockout = stageOf(state, 'knockout');
    if (!knockout.length || knockout.some(isPending)) return null;
    const last = Math.max(...knockout.map((m) => m.round));
    return last < knockoutRoundTotal(knockout) ? last + 1 : null;
}

/** Draws the winners against each other. The final comes with the match for 3rd place. */
export function drawKnockoutRound(state: TournamentState, random: Random): string {
    const round = knockoutRoundToDraw(state);
    if (round === null) throw new RuleError('Ainda não há uma ronda por sortear: acabe primeiro os jogos da ronda atual.');
    const knockout = stageOf(state, 'knockout');
    const total = knockoutRoundTotal(knockout);
    const before = knockout.filter((m) => m.round === round - 1);
    const winners = shuffle(before.flatMap((m) => (m.winner ? [m.winner] : [])), random);
    const losers = before.flatMap((m) => (m.winner && m.teamA && m.teamB ? [m.winner === m.teamA ? m.teamB : m.teamA] : []));
    const third = round === total && Boolean(state.rules.thirdPlace) && losers.length === 2;
    const tables = tablesFor(state, winners.length / 2 + (third ? 1 : 0));
    const added = neighbours(winners).map(([teamA, teamB], slot) => addMatch(state, { stage: 'knockout', round, slot, table: tables[slot], teamA, teamB, status: 'scheduled' }));
    if (third) added.push(addMatch(state, { stage: 'knockout', round, slot: 1, table: tables[1], teamA: losers[0], teamB: losers[1], status: 'scheduled', thirdPlace: true }));
    for (const match of added) settleWalkover(state, match);
    return roundName(round, total);
}

/** Two teams left: there is nothing to draw, so the final (and the 3rd place match) appears by itself. */
export function drawFinalIfReady(state: TournamentState, random: Random): boolean {
    const round = knockoutRoundToDraw(state);
    if (round === null || round !== knockoutRoundTotal(stageOf(state, 'knockout'))) return false;
    drawKnockoutRound(state, random);
    return true;
}

export function drawConsolation(state: TournamentState, random: Random): number {
    if (stageOf(state, 'consolation').length) throw new RuleError('A consolação já foi sorteada.');
    const teams = knockoutConsolationTeams(state);
    if (teams.length < 2) throw new RuleError('Ainda não há equipas suficientes para a consolação.');
    addBracket(state, 'consolation', buildBracket(shuffle(teams, random), false));
    return teams.length;
}

/** Takes matches out of the draw, unless somebody already played one of them. */
function takeBack(state: TournamentState, gone: MatchState[]) {
    if (gone.some((m) => m.status === 'played')) throw new RuleError('Esta ronda já tem resultados. Anule-os primeiro.');
    const out = new Set(gone);
    state.matches = state.matches.filter((m) => !out.has(m));
}

/**
 * Takes back the last draw while nobody has played it: a Swiss round, a
 * knockout round drawn again, or the whole final stage, so a wrong result
 * found after it was made does not cost the day.
 */
export function undoLastDraw(state: TournamentState): string {
    const knockout = stageOf(state, 'knockout');
    const list = knockout.length ? (state.rules.redraw ? knockout : []) : state.rules.pairing === 'swiss' ? stageOf(state, 'league') : [];
    const last = Math.max(0, ...list.map((m) => m.round));
    if (last >= 2) {
        const label = knockout.length ? roundName(last, knockoutRoundTotal(knockout)) : `${last}.ª jornada`;
        takeBack(state, list.filter((m) => m.round === last));
        return label;
    }
    if (knockout.length && state.rules.format !== 'knockout') {
        takeBack(state, [...knockout, ...stageOf(state, 'consolation')]);
        return 'Fase final';
    }
    throw new RuleError('Não há nenhum sorteio seguinte para anular. Para repetir o primeiro, use «Refazer sorteio».');
}

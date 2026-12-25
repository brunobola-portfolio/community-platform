/**
 * Saving the rules: what may still change after the draw, the limits of each
 * number and the ones that follow from another (Sueca's total, Buchholz only
 * in the Swiss system). Pure: returns what to write, or refuses in words.
 */

import { BARRAGE_QUALIFIERS } from './barrage';
import { RuleError } from './model';
import { DEFAULT_QUALIFIERS, DEFAULT_ROUNDS, MAX_QUALIFIERS, MAX_ROUNDS, MAX_SCORE, SUECA_POINTS_PER_GAME, validateScoring, type FormatRules } from './rules';
import { groupsError } from './schedule';
import { tieBreaksFor } from './tieBreaks';

export interface TournamentSettings extends FormatRules {
    preset: string;
    teamSize: number;
    scoreLabel: string;
    gamesPerMatch?: number;
    thirdPlace: boolean;
    feePerPlayer?: number;
    publicResults: boolean;
    showPlayers: boolean;
    notes?: string;
}

/** Fixed by the draw: the matches were made from these. */
export const STRUCTURAL = ['preset', 'format', 'legs', 'teamSize', 'gamesPerMatch', 'scoring', 'groupCount', 'qualifiersPerGroup', 'thirdPlace', 'groupMode', 'roundCount', 'pairing', 'qualifiers', 'redraw', 'consolation', 'complementary', 'sideThirdPlace'] as const;

/** The rules of an earlier tournament, for a new one: its price and its notes belong to that day. */
export function copiedRules(source: TournamentSettings): TournamentSettings {
    const { preset, format, legs, teamSize, scoreLabel, gamesPerMatch, scoring, groupCount, qualifiersPerGroup, thirdPlace, groupMode, roundCount, pairing, qualifiers, redraw, consolation, complementary, sideThirdPlace, timeLimitMinutes, freeTables, tables, publicResults, showPlayers } = source;
    return { preset, format, legs, teamSize, scoreLabel, gamesPerMatch, scoring, groupCount, qualifiersPerGroup, thirdPlace, groupMode, roundCount, pairing, qualifiers, redraw, consolation, complementary, sideThirdPlace, timeLimitMinutes, freeTables, tables, publicResults, showPlayers };
}

const whole = (value: number, min: number, max: number) => Number.isInteger(value) && value >= min && value <= max;
/** "Off" is stored as nothing, so an older tournament and a new one with the option off are the same. */
const off = (value: unknown) => value === undefined || value === false || value === 'all';

export function changesStructure(current: TournamentSettings, args: Partial<TournamentSettings>): boolean {
    return STRUCTURAL.some((key) => args[key] !== undefined && !(off(args[key]) && off(current[key])) && JSON.stringify(args[key]) !== JSON.stringify(current[key]));
}

function checkRanges(args: Partial<TournamentSettings>) {
    if (args.legs !== undefined && args.legs !== 1 && args.legs !== 2) throw new RuleError('Escolha uma volta ou duas voltas.');
    if (args.teamSize !== undefined && !whole(args.teamSize, 1, 20)) throw new RuleError('Uma equipa tem entre 1 e 20 jogadores.');
    if (args.gamesPerMatch !== undefined && !whole(args.gamesPerMatch, 1, 20)) throw new RuleError('O número de jogos por encontro vai de 1 a 20.');
    if (args.roundCount !== undefined && !whole(args.roundCount, 1, MAX_ROUNDS)) throw new RuleError(`O número de jornadas vai de 1 a ${MAX_ROUNDS}.`);
    if (args.qualifiers !== undefined && args.qualifiers !== 0 && !whole(args.qualifiers, 2, MAX_QUALIFIERS)) {
        throw new RuleError(`Vão à fase final entre 2 e ${MAX_QUALIFIERS} equipas, ou nenhuma se decidir a classificação.`);
    }
    if (args.tables !== undefined && !whole(args.tables, 0, 200)) throw new RuleError('O número de mesas vai de 0 a 200.');
    if (args.timeLimitMinutes !== undefined && args.timeLimitMinutes !== 0 && !whole(args.timeLimitMinutes, 5, 600)) throw new RuleError('O limite de tempo vai de 5 a 600 minutos.');
    if (args.feePerPlayer !== undefined && (!Number.isFinite(args.feePerPlayer) || args.feePerPlayer < 0 || args.feePerPlayer > MAX_SCORE)) throw new RuleError('O valor da inscrição não é válido.');
}

/** What belongs to the format in use: defaults filled in, and nothing left from another. */
function formatChanges(next: TournamentSettings): Partial<TournamentSettings> {
    if (next.format === 'groups' && next.groupMode === 'barrage') return { qualifiersPerGroup: BARRAGE_QUALIFIERS };
    if (next.format === 'groups') {
        const groupCount = next.groupCount ?? 2;
        const qualifiersPerGroup = next.qualifiersPerGroup ?? 2;
        if (!Number.isInteger(groupCount) || !Number.isInteger(qualifiersPerGroup)) throw new RuleError('Grupos e apurados são números inteiros.');
        const problem = groupsError(Number.MAX_SAFE_INTEGER, groupCount, Math.min(qualifiersPerGroup, 8));
        if (problem || qualifiersPerGroup > 8) throw new RuleError(problem ?? 'Passam no máximo 8 equipas por grupo.');
        return { groupCount, qualifiersPerGroup };
    }
    if (next.format === 'rounds') {
        return { roundCount: next.roundCount ?? DEFAULT_ROUNDS, pairing: next.pairing ?? 'random', qualifiers: next.qualifiers ?? DEFAULT_QUALIFIERS };
    }
    return {};
}

/** The fields to write for these arguments; keys set to undefined are cleared. */
export function settingsChanges(current: TournamentSettings, args: Partial<TournamentSettings>): Partial<TournamentSettings> {
    checkRanges(args);
    const changes: Partial<TournamentSettings> = { ...args };
    if (args.gamesPerMatch !== undefined && (args.scoring?.fixedTotal !== undefined || current.scoring.fixedTotal !== undefined)) {
        // Sueca: the total follows the number of games, so the two never disagree
        const scoring = args.scoring ?? current.scoring;
        if (scoring.fixedTotal !== undefined) changes.scoring = { ...scoring, fixedTotal: args.gamesPerMatch * SUECA_POINTS_PER_GAME };
    }
    if (args.scoreLabel !== undefined) changes.scoreLabel = args.scoreLabel.trim() || 'Pontos';
    if (args.notes !== undefined) changes.notes = args.notes.trim() || undefined;
    if (args.tables !== undefined) changes.tables = args.tables || undefined;
    if (args.feePerPlayer !== undefined) changes.feePerPlayer = args.feePerPlayer || undefined;
    if (args.timeLimitMinutes !== undefined) changes.timeLimitMinutes = args.timeLimitMinutes || undefined;
    if (args.freeTables !== undefined) changes.freeTables = args.freeTables || undefined;
    if (args.groupMode !== undefined) changes.groupMode = off(args.groupMode) ? undefined : args.groupMode;
    if (args.redraw !== undefined) changes.redraw = args.redraw || undefined;
    if (args.consolation !== undefined) changes.consolation = args.consolation || undefined;
    if (args.complementary !== undefined) changes.complementary = args.complementary || undefined;
    if (args.sideThirdPlace !== undefined) changes.sideThirdPlace = args.sideThirdPlace || undefined;
    const next = { ...current, ...changes };
    // Both belong to the consolation: without it they mean nothing
    if (!next.consolation) Object.assign(changes, { complementary: undefined, sideThirdPlace: undefined });
    Object.assign(changes, formatChanges(next));
    if (changes.scoring || (args.pairing !== undefined && current.scoring.tieBreaks)) {
        const scoring = changes.scoring ?? current.scoring;
        const problem = validateScoring(scoring);
        if (problem) throw new RuleError(problem);
        const swiss = next.format === 'rounds' && next.pairing === 'swiss';
        changes.scoring = scoring.tieBreaks ? { ...scoring, tieBreaks: tieBreaksFor(scoring.tieBreaks, swiss) } : scoring;
    }
    const scoring = changes.scoring ?? current.scoring;
    // Left behind by another format, they would shorten the 3rd round of a plain group, or every
    // match of a straight knockout, which has one target and no field for a second one
    const strayBarrage = scoring.targetScoreBarrage !== undefined && !(next.format === 'groups' && next.groupMode === 'barrage');
    const strayKnockout = scoring.targetScoreKnockout !== undefined && next.format === 'knockout';
    if (strayBarrage || strayKnockout) {
        changes.scoring = { ...scoring, ...(strayBarrage && { targetScoreBarrage: undefined }), ...(strayKnockout && { targetScoreKnockout: undefined }) };
    }
    return changes;
}

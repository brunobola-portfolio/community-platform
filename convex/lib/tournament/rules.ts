/**
 * Tournament rules shared by the server and the browser: formats, presets per
 * game and how a single result is checked. Pure, so the backoffice can warn
 * before saving and the server refuses the same things.
 */

import { MAX_SCORE } from './constants';
import { tieBreaksError } from './tieBreaks';

export * from './constants';
export { TOURNAMENT_PRESETS, findPreset, presetFamilies, presetForModality, presetRules, variantsOf, type PresetRules, type TournamentPreset } from './presets';

export type TournamentFormat = 'league' | 'groups' | 'knockout' | 'rounds';
/** "scored": the table follows total points scored (traditional Sueca); "points": 3/1/0 style. */
export type RankBy = 'scored' | 'points';

export type PairingMode = 'random' | 'swiss';
export type GroupMode = 'all' | 'barrage';
/** The brackets of the losers: "consolação" and, for those who lose there too, "complementar". */
export type SideStage = 'consolation' | 'complementary';
export type BracketStage = 'knockout' | SideStage;
export type MatchStage = 'league' | 'group' | BracketStage;

export interface ScoringRules {
    /** Both scores of a match add up to this (Sueca: games × 120); unset = free scores. */
    fixedTotal?: number;
    rankBy: RankBy;
    winPoints: number;
    drawPoints: number;
    lossPoints: number;
    /** League and group matches may end level; knockout matches never do. */
    allowDraws: boolean;
    /** First to this many points wins (petanca: 13). */
    targetScore?: number;
    /** The knockout may be shorter (petanca: 11); unset = targetScore. */
    targetScoreKnockout?: number;
    /** The decider of a pool may be shorter too (federation events: 11); unset = targetScore. */
    targetScoreBarrage?: number;
    /** Tie-breaks in order (names in tieBreaks.ts); unset = the usual order of `rankBy`. */
    tieBreaks?: string[];
}

/** Everything that decides who plays whom; a tournament document fits it as it is. */
export interface FormatRules {
    format: TournamentFormat;
    legs: number;
    scoring: ScoringRules;
    groupCount?: number;
    qualifiersPerGroup?: number;
    /** "barrage": pools of 4 (or 3) with winners, losers and a decider; two go through. */
    groupMode?: GroupMode;
    /** Format "rounds": how many everyone plays, how they are paired and how many go on. */
    roundCount?: number;
    pairing?: PairingMode;
    qualifiers?: number;
    thirdPlace?: boolean;
    /** Winners are drawn again at every knockout round instead of following a fixed bracket. */
    redraw?: boolean;
    /** A second bracket for those out early. */
    consolation?: boolean;
    /** A third one, for those who lose their first match in the consolation. */
    complementary?: boolean;
    /** The brackets of the losers have a 3rd place match too. */
    sideThirdPlace?: boolean;
    tables?: number;
    freeTables?: boolean;
    timeLimitMinutes?: number;
}

/** Side brackets in the order they are filled, with what everyone calls them. */
export const SIDE_STAGES: readonly SideStage[] = ['consolation', 'complementary'];
export const SIDE_LABEL: Record<SideStage, string> = { consolation: 'Consolação', complementary: 'Complementar' };

export const isSideStage = (stage: MatchStage): stage is SideStage => stage === 'consolation' || stage === 'complementary';
/** Someone always goes through, up to a final; league and group matches are not like that. */
export const isBracketStage = (stage: MatchStage): stage is BracketStage => stage === 'knockout' || isSideStage(stage);

export const FORMAT_LABELS: Record<TournamentFormat, string> = {
    league: 'Todos contra todos (liga)',
    groups: 'Grupos e eliminatórias',
    knockout: 'Eliminatória direta',
    rounds: 'Jornadas e fase final',
};

/** Checks the rules an admin saves; returns the message to show, or null. */
export function validateScoring(rules: ScoringRules): string | null {
    if (rules.fixedTotal !== undefined && (!Number.isInteger(rules.fixedTotal) || rules.fixedTotal < 1 || rules.fixedTotal > MAX_SCORE)) {
        return 'O total de pontos por encontro tem de ser um número inteiro positivo.';
    }
    for (const value of [rules.winPoints, rules.drawPoints, rules.lossPoints]) {
        if (!Number.isInteger(value) || value < 0 || value > 100) return 'Os pontos por vitória, empate e derrota vão de 0 a 100.';
    }
    if (rules.winPoints < rules.drawPoints || rules.drawPoints < rules.lossPoints) {
        return 'Uma vitória não pode valer menos do que um empate, nem um empate menos do que uma derrota.';
    }
    for (const target of [rules.targetScore, rules.targetScoreKnockout, rules.targetScoreBarrage]) {
        if (target !== undefined && (!Number.isInteger(target) || target < 1 || target > 999)) return 'Os pontos para ganhar um jogo vão de 1 a 999.';
    }
    if (rules.targetScore !== undefined && rules.fixedTotal !== undefined) return 'Escolha uma das regras: total fixo por encontro ou jogos até um número de pontos.';
    if (rules.tieBreaks) return tieBreaksError(rules.tieBreaks);
    return null;
}

/** The other side of a fixed-total score (Sueca: type 87, the other team has 513 of 600). */
export function complementScore(rules: Pick<ScoringRules, 'fixedTotal'>, value: number): number | null {
    if (rules.fixedTotal === undefined || !Number.isInteger(value) || value < 0 || value > rules.fixedTotal) return null;
    return rules.fixedTotal - value;
}

/** Where a match stands: enough to know the points that win it. */
export interface MatchPlace { stage: MatchStage; round: number }

/** Points that win a match at this stage (petanca: 13, perhaps 11 in the final stage); undefined = free score. */
export function matchTarget(rules: ScoringRules, { stage, round }: MatchPlace): number | undefined {
    if (isBracketStage(stage)) return rules.targetScoreKnockout ?? rules.targetScore;
    // Only pools with a decider have the option, and there round 3 is the decider
    return stage === 'group' && round === 3 ? rules.targetScoreBarrage ?? rules.targetScore : rules.targetScore;
}

/**
 * What a team without an opponent is given. Petanca: 13–7, the usual figure
 * for an exempt team: a win worth having, but not a thrashing that would help
 * on points difference. Up to 13 the seven stays (11–7), except in very short
 * games; above 13, and with a fixed total, the same 13:7 share is kept. With
 * free scores it is the smallest win, 1–0.
 */
export function byeScore(rules: Pick<ScoringRules, 'targetScore' | 'fixedTotal'>): { won: number; lost: number } {
    if (rules.targetScore !== undefined) {
        const target = rules.targetScore;
        return { won: target, lost: target <= 13 ? Math.min(7, target - 1) : Math.round((target * 7) / 13) };
    }
    if (rules.fixedTotal !== undefined) {
        const won = Math.round((rules.fixedTotal * 13) / 20);
        return { won, lost: rules.fixedTotal - won };
    }
    return { won: 1, lost: 0 };
}

export interface ResultInput {
    scoreA: number;
    scoreB: number;
    /** Only for a level knockout match: who goes through (tie-break game, draw of lots). */
    winner?: 'A' | 'B';
}

export interface ResultOptions {
    /** First to this many points wins. */
    target?: number;
    /** Played against the clock: the winner may stop short of the target. */
    timed?: boolean;
}

/** The part of a result that depends on "first to 13". */
function targetError({ scoreA, scoreB }: ResultInput, { target, timed }: ResultOptions): string | null {
    if (target === undefined) return null;
    const [high, low] = [Math.max(scoreA, scoreB), Math.min(scoreA, scoreB)];
    if (high > target) return `O jogo acaba aos ${target}: ninguém pode ter ${high}.`;
    if (low === target) return `Só uma equipa chega aos ${target}. Confirme os pontos de quem perdeu.`;
    if (high < target && !timed) return `O jogo é até aos ${target}: quem ganhou tem de ter exatamente ${target}.`;
    return null;
}

/** Why a result cannot be saved, in words for the person at the table; null when it can. */
export function resultError(rules: ScoringRules, input: ResultInput, knockout: boolean, options: ResultOptions = {}): string | null {
    const { scoreA, scoreB } = input;
    if (!Number.isInteger(scoreA) || !Number.isInteger(scoreB)) return 'Escreva números inteiros, sem casas decimais.';
    if (scoreA < 0 || scoreB < 0) return 'Os resultados não podem ser negativos.';
    if (scoreA > MAX_SCORE || scoreB > MAX_SCORE) return `Os resultados vão até ${MAX_SCORE}.`;
    if (rules.fixedTotal !== undefined && (scoreA > rules.fixedTotal || scoreB > rules.fixedTotal)) {
        return `Cada equipa faz no máximo ${rules.fixedTotal} num encontro.`;
    }
    if (rules.fixedTotal !== undefined && scoreA + scoreB !== rules.fixedTotal) {
        return `Os dois resultados têm de somar ${rules.fixedTotal} (agora somam ${scoreA + scoreB}).`;
    }
    const offTarget = targetError(input, options);
    if (offTarget) return offTarget;
    if (scoreA === scoreB && options.target !== undefined && (knockout ? !input.winner : !rules.allowDraws)) {
        return 'Empate no fim do tempo: joga-se mais uma mão. Lance o resultado com o ponto que desempatou.';
    }
    if (scoreA === scoreB) {
        if (knockout && !input.winner) return 'Empate numa eliminatória: indique quem passa (jogo de desempate).';
        if (!knockout && !rules.allowDraws) return 'Esta modalidade não tem empates. Confirme o resultado.';
    }
    return null;
}

/** "A" | "B" | "draw" for a saved result. */
export function resultSide(input: ResultInput): 'A' | 'B' | 'draw' {
    if (input.scoreA > input.scoreB) return 'A';
    if (input.scoreB > input.scoreA) return 'B';
    return input.winner ?? 'draw';
}

/** Barrage pools and knockouts need someone to go through; a league match may end level. */
export function needsWinner(rules: Pick<FormatRules, 'groupMode'>, stage: MatchStage): boolean {
    return isBracketStage(stage) || (stage === 'group' && rules.groupMode === 'barrage');
}

/** The check of one match of one tournament: the same on the phone, before saving, and on the server. */
export function matchResultError(rules: FormatRules, match: MatchPlace, input: ResultInput): string | null {
    return resultError(rules.scoring, input, needsWinner(rules, match.stage), { target: matchTarget(rules.scoring, match), timed: Boolean(rules.timeLimitMinutes) });
}

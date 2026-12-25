/**
 * What a draw will produce, before anyone presses the button: how many rounds
 * and matches, and roughly how long it takes with the courts there are. An
 * estimate for planning the day, never used to draw.
 */

import { barrageGroupCount, barrageMatchCount } from './barrage';
import { bracketSize, hasThirdPlace, roundCount } from './bracket';
import { effectiveRounds } from './pairing';
import { DEFAULT_QUALIFIERS, DEFAULT_ROUNDS, matchTarget, type FormatRules, type MatchStage } from './rules';
import { splitIntoGroups } from './schedule';

export interface Plan {
    /** Matches of each round of the first stage, in order. */
    first: number[];
    /** Matches of each round of the final stage (the last one may include 3rd place). */
    final: number[];
    /** Matches of the consolation, round by round; a straight knockout only knows them roughly. */
    consolation: number[];
    /** Matches of the complementary, always roughly: it depends on who loses first in the consolation. */
    complementary: number[];
    /** Rounds of the consolation the complementary waits for. */
    complementaryAfter: number;
    /** Teams in the final stage. */
    qualified: number;
}

export function bracketRounds(teams: number, third: boolean): number[] {
    if (teams < 2) return [];
    const size = bracketSize(teams);
    const rounds = Array.from({ length: roundCount(size) }, (_, r) => (r === 0 ? teams - size / 2 : size / 2 ** (r + 1)));
    if (third && hasThirdPlace(teams)) rounds[rounds.length - 1] += 1;
    return rounds;
}

/** Rounds of several groups played side by side: the first rounds together, then the second ones… */
const sideBySide = (groups: number[][]): number[] => Array.from({ length: Math.max(0, ...groups.map((g) => g.length)) }, (_, r) => groups.reduce((sum, g) => sum + (g[r] ?? 0), 0));

const everyoneMeets = (size: number, legs: number): number[] => Array(Math.max(0, size % 2 === 0 ? size - 1 : size) * legs).fill(Math.floor(size / 2));

/** Rounds of a bracket whose losers go to the next one: the second too when some teams are exempt from the first. */
function losingRounds(teams: number): number {
    if (teams < 2) return 0;
    const size = bracketSize(teams);
    return Math.max(0, Math.min(size === teams ? 1 : 2, roundCount(size) - 2));
}

/** Roughly how many teams lose the first match they play in a bracket this big. */
export function firstLosers(teams: number): number {
    const early = losingRounds(teams);
    if (!early) return 0;
    const size = bracketSize(teams);
    const played = teams - size / 2;
    return early === 1 ? played : Math.round((played + size / 4 + Math.max(played, size / 4)) / 2);
}

export function planOf(rules: FormatRules, teams: number): Plan {
    const plan: Plan = { first: [], final: [], consolation: [], complementary: [], complementaryAfter: 0, qualified: 0 };
    if (teams < 2) return plan;
    if (rules.format === 'league') plan.first = everyoneMeets(teams, rules.legs);
    if (rules.format === 'rounds') {
        plan.first = Array(effectiveRounds(rules.roundCount ?? DEFAULT_ROUNDS, teams)).fill(Math.floor(teams / 2));
        plan.qualified = Math.min(teams, rules.qualifiers ?? DEFAULT_QUALIFIERS);
    }
    if (rules.format === 'groups' && rules.groupMode === 'barrage') {
        const sizes = splitIntoGroups(Array.from({ length: teams }, String), barrageGroupCount(teams)).map((g) => g.length);
        plan.first = sideBySide(sizes.map((size) => (barrageMatchCount(size) === 5 ? [2, 2, 1] : [1, 1, 1])));
        plan.qualified = sizes.length * 2;
    } else if (rules.format === 'groups') {
        const sizes = splitIntoGroups(Array.from({ length: teams }, String), rules.groupCount ?? 2).map((g) => g.length);
        plan.first = sideBySide(sizes.map((size) => everyoneMeets(size, rules.legs)));
        plan.qualified = sizes.length * (rules.qualifiersPerGroup ?? 2);
    }
    if (rules.format === 'knockout') plan.qualified = teams;
    plan.final = bracketRounds(plan.qualified, Boolean(rules.thirdPlace));
    if (rules.consolation && plan.qualified) {
        const inConsolation = rules.format === 'knockout' ? firstLosers(teams) : teams - plan.qualified;
        const third = Boolean(rules.sideThirdPlace);
        plan.consolation = bracketRounds(inConsolation, third);
        if (rules.complementary) {
            plan.complementary = bracketRounds(firstLosers(inConsolation), third);
            plan.complementaryAfter = losingRounds(inConsolation);
        }
    }
    return plan;
}

export const totalMatches = (plan: Plan) => [...plan.first, ...plan.final, ...plan.consolation, ...plan.complementary].reduce((a, b) => a + b, 0);

/** Minutes one match takes, players to their places included: the time limit, or a figure for the target. */
export function assumedMinutes(rules: Pick<FormatRules, 'scoring' | 'timeLimitMinutes'>, stage: MatchStage): number {
    if (rules.timeLimitMinutes) return rules.timeLimitMinutes + 5;
    const target = matchTarget(rules.scoring, { stage, round: 1 });
    // Petanca: around 45 minutes to 13, 40 to 11; the same pace for other targets
    return target === undefined ? 30 : Math.max(10, Math.round((target * 3.5) / 5) * 5);
}

/** Minutes from the first call to the last match, each round waiting for the one before. */
export function durationMinutes(rules: FormatRules, plan: Plan, courts: number | undefined, perMatch?: number): number {
    const waves = (matches: number) => (matches === 0 ? 0 : Math.ceil(matches / Math.max(1, courts ?? matches)));
    const first = plan.first.reduce((sum, m) => sum + waves(m), 0) * (perMatch ?? assumedMinutes(rules, 'league'));
    // The brackets of the losers are played alongside the final stage, on the same courts
    const complementary = [...Array(plan.complementaryAfter).fill(0), ...plan.complementary];
    const together = sideBySide([plan.final, plan.consolation, complementary]);
    return first + together.reduce((sum, m) => sum + waves(m), 0) * (perMatch ?? assumedMinutes(rules, 'knockout'));
}

/** "cerca de 5 h 30", rounded to the quarter of an hour nobody would argue about. */
export function durationText(minutes: number): string {
    const rounded = Math.max(15, Math.round(minutes / 15) * 15);
    const [h, m] = [Math.floor(rounded / 60), rounded % 60];
    if (!h) return `${m} minutos`;
    return m ? `${h} h ${m}` : `${h} h`;
}

import type { Doc } from '../../../../convex/_generated/dataModel';
import { SUECA_POINTS_PER_GAME, findPreset, presetRules } from '../../../../convex/lib/tournament/rules';

/** The rules as they are being edited, before «Guardar regras». */
export type RuleDraft = Pick<Doc<'tournaments'>,
    'preset' | 'format' | 'legs' | 'teamSize' | 'scoreLabel' | 'gamesPerMatch' | 'scoring' | 'groupCount' | 'qualifiersPerGroup' | 'thirdPlace'
    | 'groupMode' | 'roundCount' | 'pairing' | 'qualifiers' | 'redraw' | 'consolation' | 'complementary' | 'sideThirdPlace' | 'timeLimitMinutes' | 'freeTables'
    | 'tables' | 'feePerPlayer' | 'publicResults' | 'showPlayers' | 'notes'>;

/** What every section of the rules screen receives. */
export interface RuleSectionProps {
    draft: RuleDraft;
    onChange: (patch: Partial<RuleDraft>) => void;
    locked: boolean;
}

/** A preset fills in the format and the scoring; the team size, the fee and the numbers of the day stay. */
export function withPreset(draft: RuleDraft, id: string): RuleDraft {
    const preset = findPreset(id);
    const rules = presetRules(preset);
    const plainGroups = preset.format === 'groups' && rules.groupMode !== 'barrage';
    return {
        ...draft,
        ...rules,
        legs: preset.family ? 1 : draft.legs,
        groupCount: plainGroups ? draft.groupCount ?? 2 : draft.groupCount,
        qualifiersPerGroup: plainGroups ? draft.qualifiersPerGroup ?? 2 : rules.qualifiersPerGroup ?? draft.qualifiersPerGroup,
        // Handing out courts is a choice of the day: a preset turns it on, never off
        freeTables: rules.freeTables ?? draft.freeTables,
    };
}

export const withGames = (draft: RuleDraft, games: number | undefined): Partial<RuleDraft> => ({
    gamesPerMatch: games,
    scoring: {
        ...draft.scoring,
        fixedTotal: games === undefined ? undefined : games * SUECA_POINTS_PER_GAME,
        // A fixed total and "first to 13" cannot both decide a match
        ...(games === undefined ? {} : { targetScore: undefined, targetScoreKnockout: undefined, targetScoreBarrage: undefined }),
    },
});

/** What is sent: "off" travels as an explicit value, since a missing field would mean "leave it as it was". */
export function toArgs(draft: RuleDraft, locked: boolean) {
    const anyTime = {
        tables: draft.tables ?? 0,
        timeLimitMinutes: draft.timeLimitMinutes ?? 0,
        freeTables: draft.freeTables ?? false,
        feePerPlayer: draft.feePerPlayer ?? 0,
        publicResults: draft.publicResults,
        showPlayers: draft.showPlayers,
        notes: draft.notes ?? '',
        scoreLabel: draft.scoreLabel,
    };
    if (locked) return anyTime;
    return {
        ...anyTime,
        preset: draft.preset,
        format: draft.format,
        legs: draft.legs,
        teamSize: draft.teamSize,
        gamesPerMatch: draft.gamesPerMatch,
        scoring: draft.scoring,
        groupCount: draft.groupCount,
        qualifiersPerGroup: draft.qualifiersPerGroup,
        thirdPlace: draft.thirdPlace,
        groupMode: draft.groupMode ?? 'all' as const,
        roundCount: draft.roundCount,
        pairing: draft.pairing,
        qualifiers: draft.qualifiers,
        redraw: draft.redraw ?? false,
        consolation: draft.consolation ?? false,
        complementary: draft.complementary ?? false,
        sideThirdPlace: draft.sideThirdPlace ?? false,
    };
}

export const toNumber = (value: string) => (value === '' ? undefined : Number(value));

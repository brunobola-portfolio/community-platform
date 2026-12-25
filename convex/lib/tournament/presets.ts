import { DEFAULT_QUALIFIERS, DEFAULT_ROUNDS, SUECA_POINTS_PER_GAME } from './constants';
import { PETANCA_TIE_BREAKS, SCORED_TIE_BREAKS, SWISS_TIE_BREAKS } from './tieBreaks';
import type { FormatRules, ScoringRules, TournamentFormat } from './rules';

/**
 * The games the platform knows, each with the rules most people play by.
 * Games with more than one usual way to run the day (petanca) come as variants
 * of the same family: the board picks one and everything else is filled in.
 */

export interface TournamentPreset {
    id: string;
    label: string;
    /** People per team: 2 for Sueca, 1 for snooker. */
    teamSize: number;
    format: TournamentFormat;
    scoreLabel: string;
    /** Sueca: games per match; the fixed total is games × 120. */
    gamesPerMatch?: number;
    scoring: ScoringRules;
    hint: string;
    /** Presets of one game share it; the variant is the name of this way of playing. */
    family?: string;
    variant?: string;
    /** Rules beyond the format and the scoring that this way of playing brings. */
    rules?: Partial<Omit<FormatRules, 'format' | 'scoring'>>;
    /** Team sizes people really play this game in, offered as buttons. */
    teamSizes?: { size: number; label: string }[];
    /** Said next to the team size. */
    teamSizeNote?: string;
}

const LEAGUE_POINTS = { winPoints: 3, drawPoints: 1, lossPoints: 0 };
/** Petanca tables count games won, nothing else. */
const WINS_ONLY = { winPoints: 1, drawPoints: 0, lossPoints: 0 };

const PETANCA = {
    label: 'Petanca', family: 'petanca', teamSize: 2, scoreLabel: 'Pontos',
    teamSizes: [{ size: 1, label: 'Individual' }, { size: 2, label: 'Dupletes' }, { size: 3, label: 'Tripletes' }],
    teamSizeNote: '3 bolas por jogador; 2 em tripletes.',
} as const;

const petancaScoring = (targetScoreKnockout: number, tieBreaks = PETANCA_TIE_BREAKS): ScoringRules => ({
    rankBy: 'points', ...WINS_ONLY, allowDraws: false, targetScore: 13, targetScoreKnockout, tieBreaks: [...tieBreaks],
});

export const TOURNAMENT_PRESETS: TournamentPreset[] = [
    {
        id: 'sueca', label: 'Sueca', teamSize: 2, format: 'league', scoreLabel: 'Pontos', gamesPerMatch: 5,
        scoring: { fixedTotal: 5 * SUECA_POINTS_PER_GAME, rankBy: 'scored', ...LEAGUE_POINTS, allowDraws: true },
        hint: 'Duplas, todos contra todos. Cada encontro soma jogos × 120 pontos e ganha quem junta mais pontos no total.',
    },
    {
        id: 'sueca-vitorias', label: 'Sueca (por vitórias)', teamSize: 2, format: 'league', scoreLabel: 'Pontos', gamesPerMatch: 5,
        scoring: { fixedTotal: 5 * SUECA_POINTS_PER_GAME, rankBy: 'points', ...LEAGUE_POINTS, allowDraws: true },
        hint: 'Como a Sueca, mas a tabela conta vitórias (3), empates (1) e derrotas (0); os pontos servem de desempate.',
    },
    {
        id: 'futsal', label: 'Futsal', teamSize: 5, format: 'groups', scoreLabel: 'Golos',
        scoring: { rankBy: 'points', ...LEAGUE_POINTS, allowDraws: true },
        hint: 'Grupos e depois eliminatórias. Vitória 3, empate 1, derrota 0.',
    },
    {
        id: 'chinquilho', label: 'Chinquilho', teamSize: 2, format: 'league', scoreLabel: 'Pontos',
        scoring: { rankBy: 'points', ...LEAGUE_POINTS, allowDraws: false },
        hint: 'Duplas, todos contra todos. Cada encontro tem um vencedor.',
    },
    {
        ...PETANCA, teamSizes: [...PETANCA.teamSizes], id: 'petanca', variant: 'Jornadas e fase final', format: 'rounds',
        scoring: petancaScoring(11),
        rules: { roundCount: DEFAULT_ROUNDS, pairing: 'random', qualifiers: DEFAULT_QUALIFIERS, redraw: true, thirdPlace: true, freeTables: true },
        hint: 'Todos jogam 5 jornadas a 13 pontos. As 8 melhores vão à fase final a 11, com novo sorteio em cada ronda.',
    },
    {
        ...PETANCA, teamSizes: [...PETANCA.teamSizes], id: 'petanca-grupos', variant: 'Séries de 4 com consolação', format: 'groups',
        scoring: petancaScoring(13),
        rules: { groupMode: 'barrage', qualifiersPerGroup: 2, thirdPlace: true, consolation: true, freeTables: true },
        hint: 'Grupos de 4 com barragem: passam 2 ao quadro principal e os outros 2 jogam a consolação. Habitual em torneios com equipas de outros clubes.',
    },
    {
        ...PETANCA, teamSizes: [...PETANCA.teamSizes], id: 'petanca-pontos', variant: 'Jornadas por pontos marcados', format: 'rounds',
        scoring: { ...petancaScoring(11, SCORED_TIE_BREAKS), rankBy: 'scored' },
        rules: { roundCount: DEFAULT_ROUNDS, pairing: 'random', qualifiers: DEFAULT_QUALIFIERS, redraw: true, thirdPlace: true, freeTables: true },
        hint: 'Todos jogam 5 jornadas a 13 pontos e a tabela soma os pontos marcados, mesmo nos jogos perdidos. As 8 com mais pontos vão à fase final.',
    },
    {
        ...PETANCA, teamSizes: [...PETANCA.teamSizes], id: 'petanca-suico', variant: 'Suíço', format: 'rounds',
        scoring: petancaScoring(13, SWISS_TIE_BREAKS),
        rules: { roundCount: DEFAULT_ROUNDS, pairing: 'swiss', qualifiers: 0, freeTables: true },
        hint: 'Em cada jornada jogam entre si equipas com resultados parecidos. Ao fim de 5 jornadas, a tabela decide.',
    },
    {
        ...PETANCA, teamSizes: [...PETANCA.teamSizes], id: 'petanca-eliminatoria', variant: 'Eliminatória direta', format: 'knockout',
        scoring: petancaScoring(13),
        rules: { thirdPlace: true, consolation: true, freeTables: true },
        hint: 'Quem perde sai do quadro principal e vai à consolação. O formato mais rápido para muitas equipas.',
    },
    {
        id: 'snooker', label: 'Snooker', teamSize: 1, format: 'knockout', scoreLabel: 'Frames',
        scoring: { rankBy: 'points', ...LEAGUE_POINTS, allowDraws: false },
        hint: 'Individual, eliminatória direta. O resultado é o número de frames ganhos.',
    },
    {
        id: 'matraquilhos', label: 'Matraquilhos', teamSize: 2, format: 'knockout', scoreLabel: 'Golos',
        scoring: { rankBy: 'points', ...LEAGUE_POINTS, allowDraws: false },
        hint: 'Duplas, eliminatória direta.',
    },
    {
        id: 'outro', label: 'Outra modalidade', teamSize: 1, format: 'league', scoreLabel: 'Pontos',
        scoring: { rankBy: 'points', ...LEAGUE_POINTS, allowDraws: true },
        hint: 'Regras genéricas: vitória 3, empate 1, derrota 0. Tudo pode ser ajustado.',
    },
];

export function findPreset(id: string | undefined): TournamentPreset {
    return TOURNAMENT_PRESETS.find((p) => p.id === id) ?? TOURNAMENT_PRESETS[TOURNAMENT_PRESETS.length - 1];
}

/** The preset that matches an event's free-text modality ("Sueca" → sueca). */
export function presetForModality(modality: string | undefined): TournamentPreset {
    const plain = (modality ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
    const hit = TOURNAMENT_PRESETS.find((p) => p.id !== 'outro' && plain.includes(p.id.split('-')[0]));
    return hit ?? findPreset('outro');
}

/** One entry per game: the first preset of each family stands for all its variants. */
export function presetFamilies(): TournamentPreset[] {
    return TOURNAMENT_PRESETS.filter((p, i, all) => !p.family || all.findIndex((x) => x.family === p.family) === i);
}

/** The ways of playing one game, or an empty list when there is only one. */
export function variantsOf(id: string | undefined): TournamentPreset[] {
    const family = findPreset(id).family;
    return family ? TOURNAMENT_PRESETS.filter((p) => p.family === family) : [];
}

export type PresetRules = Pick<FormatRules, 'format' | 'legs' | 'scoring' | 'groupCount' | 'qualifiersPerGroup' | 'groupMode' | 'roundCount' | 'pairing' | 'qualifiers' | 'redraw' | 'consolation' | 'complementary' | 'sideThirdPlace' | 'freeTables'> & {
    preset: string;
    scoreLabel: string;
    gamesPerMatch?: number;
    thirdPlace: boolean;
};

/** Every rule a preset decides, so choosing another leaves nothing behind from the one before. */
export function presetRules(preset: TournamentPreset): PresetRules {
    const groups = preset.format === 'groups';
    return {
        preset: preset.id,
        format: preset.format,
        legs: 1,
        scoreLabel: preset.scoreLabel,
        gamesPerMatch: preset.gamesPerMatch,
        scoring: preset.scoring,
        groupCount: groups ? 2 : undefined,
        qualifiersPerGroup: groups ? 2 : undefined,
        groupMode: undefined,
        roundCount: undefined,
        pairing: undefined,
        qualifiers: undefined,
        redraw: undefined,
        consolation: undefined,
        complementary: undefined,
        sideThirdPlace: undefined,
        freeTables: undefined,
        ...preset.rules,
        thirdPlace: preset.rules?.thirdPlace ?? (preset.format !== 'league' && preset.format !== 'rounds'),
    };
}

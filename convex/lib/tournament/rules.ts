/**
 * Tournament rules shared by the server and the browser: formats, presets per
 * game and how a single result is checked. Pure, so the backoffice can warn
 * before saving and the server refuses the same things.
 */

export type TournamentFormat = 'league' | 'groups' | 'knockout' | 'rounds';
/** "scored": the table follows total points scored (traditional Sueca); "points": 3/1/0 style. */
export type RankBy = 'scored' | 'points';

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
    /** Tie-breaks in order; unset = the usual order of `rankBy`. */
    tieBreaks?: string[];
}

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
}

/** Points in one game of Sueca; a match of N games always adds up to N × 120. */
export const SUECA_POINTS_PER_GAME = 120;
export const SUECA_GAME_OPTIONS = [3, 5, 7, 9] as const;
/** Highest score anyone may type; stops a slipped finger (6000 for 600) at the door. */
export const MAX_SCORE = 9999;
export const MAX_TEAMS = 128;
export const MAX_TEAM_PLAYERS = 20;

const LEAGUE_POINTS = { winPoints: 3, drawPoints: 1, lossPoints: 0 };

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
        id: 'petanca', label: 'Petanca', teamSize: 2, format: 'groups', scoreLabel: 'Pontos',
        scoring: { rankBy: 'points', ...LEAGUE_POINTS, allowDraws: false },
        hint: 'Jogos a 13 pontos, grupos e eliminatórias.',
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
    return null;
}

/** The other side of a fixed-total score (Sueca: type 87, the other team has 513 of 600). */
export function complementScore(rules: Pick<ScoringRules, 'fixedTotal'>, value: number): number | null {
    if (rules.fixedTotal === undefined || !Number.isInteger(value) || value < 0 || value > rules.fixedTotal) return null;
    return rules.fixedTotal - value;
}

export interface ResultInput {
    scoreA: number;
    scoreB: number;
    /** Only for a level knockout match: who goes through (tie-break game, draw of lots). */
    winner?: 'A' | 'B';
}

/** Why a result cannot be saved, in words for the person at the table; null when it can. */
export function resultError(rules: ScoringRules, input: ResultInput, knockout: boolean): string | null {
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

import { durationMinutes, durationText, planOf } from '../../convex/lib/tournament/estimate';
import { variantsOf, type TournamentPreset } from '../../convex/lib/tournament/rules';
import type { ManualBlock } from './types';

/**
 * The comparison tables of the petanca manual. Durations come from the same
 * estimate the backoffice shows before a draw, so paper and screen never
 * disagree when a rule or an assumption changes.
 */

const DAYS = [{ teams: 12, courts: 6 }, { teams: 16, courts: 8 }, { teams: 16, courts: 4 }, { teams: 32, courts: 8 }];

/** What each way of playing means for the people, in words the estimate cannot give. */
const IN_WORDS: Record<string, { games: string; teams: string; goodFor: string }> = {
    petanca: { games: '5, e mais 1 a 3 na fase final', teams: '9 ou mais', goodFor: 'Um dia inteiro de convívio, com um vencedor claro.' },
    'petanca-grupos': { games: '2 ou 3, e a fase final para quem passa', teams: '6 ou mais', goodFor: 'Um dia mais curto, com emoção desde o primeiro jogo.' },
    'petanca-suico': { games: '5 para todos', teams: '6 ou mais', goodFor: 'Uma tarde em que ninguém fica a ver, com pistas para todos.' },
    'petanca-eliminatoria': { games: '1 no mínimo; quase todos fazem 2 ou mais', teams: '6 ou mais', goodFor: 'Muitas equipas e poucas horas.' },
};

export function formatDuration(preset: TournamentPreset, teams: number, courts: number): string {
    const rules = { format: preset.format, legs: 1, scoring: preset.scoring, ...preset.rules };
    return durationText(durationMinutes(rules, planOf(rules, teams), courts));
}

const ways = variantsOf('petanca');
const nameOf = (preset: TournamentPreset) => `**${preset.variant}**`;

export const WAYS_TABLE: ManualBlock = {
    kind: 'table',
    title: 'As quatro formas de jogar',
    head: ['Forma', 'Jogos por equipa', 'Equipas', 'Boa para'],
    rows: ways.map((p) => [nameOf(p), IN_WORDS[p.id].games, IN_WORDS[p.id].teams, IN_WORDS[p.id].goodFor]),
};

export const DURATION_TABLE: ManualBlock = {
    kind: 'table',
    title: 'Quanto tempo leva, mais ou menos',
    head: ['Forma', ...DAYS.map((d) => `${d.teams} equipas, ${d.courts} pistas`)],
    rows: ways.map((p) => [nameOf(p), ...DAYS.map((d) => formatDuration(p, d.teams, d.courts))]),
};

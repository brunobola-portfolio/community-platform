import { barrageGroupCount } from '../convex/lib/tournament/barrage';
import { bracketSize } from '../convex/lib/tournament/bracket';
import { durationMinutes, durationText, planOf, totalMatches } from '../convex/lib/tournament/estimate';
import { maxRounds } from '../convex/lib/tournament/pairing';
import { DEFAULT_QUALIFIERS, DEFAULT_ROUNDS, FORMAT_LABELS, byeScore, findPreset, type FormatRules, type ScoringRules } from '../convex/lib/tournament/rules';
import { cleanTieBreaks, TIE_BREAK_TEXT } from '../convex/lib/tournament/tieBreaks';
import type { RoundView } from './tournamentView';
import type { StandingRow } from '../convex/lib/tournament/standings';

/**
 * The words around a tournament: what a playing place is called, the order of
 * the table as a sentence, and what a draw will produce. One source for the
 * backoffice, the public page, the TV and the paper.
 */

/** Petanca is played on courts ("pistas"); every other game keeps tables ("mesas"). */
export function courtNoun(tournament: { preset?: string }): { one: string; many: string } {
    return findPreset(tournament.preset).family === 'petanca' ? { one: 'Pista', many: 'pistas' } : { one: 'Mesa', many: 'mesas' };
}

/** A pool of four with a decider is a "série" to whoever plays petanca; anything else is a group. */
export const poolName = (tournament: Pick<FormatRules, 'groupMode'>, group: string) => `${tournament.groupMode === 'barrage' ? 'Série' : 'Grupo'} ${group}`;

/** "Isento nesta jornada (conta como 13–7): Os Ases." or, in a pool of three, who waits for the second match. */
export function exemptText(tournament: Pick<FormatRules, 'scoring'>, round: Pick<RoundView, 'exempt' | 'stage'>): string {
    const names = round.exempt.map((t) => t.name).join(', ');
    if (round.stage === 'group') return `${round.exempt.length === 1 ? 'Entra' : 'Entram'} só no 2.º jogo da série: ${names}.`;
    const { won, lost } = byeScore(tournament.scoring);
    return `Isento nesta jornada (conta como ${won}–${lost}): ${names}.`;
}

/** Matches are called to a court, or played against the clock: the board says when each one starts. */
export const usesCalls = (tournament: Pick<FormatRules, 'freeTables' | 'timeLimitMinutes'>) => Boolean(tournament.freeTables || tournament.timeLimitMinutes);

/** What a table needs to know about the tournament it shows: pass it with a spread. */
export const tableProps = (tournament: Pick<FormatRules, 'scoring' | 'format' | 'pairing'> & { scoreLabel: string }) => ({
    rankBy: tournament.scoring.rankBy,
    scoreLabel: tournament.scoreLabel,
    winsOnly: countsWinsOnly(tournament.scoring),
    extra: extraColumns(tournament),
});

/** The small line under a team's name: its players and its club, whichever are known. */
export const teamSubtitle = (team: { players: string[]; club?: string }) => [team.players.join(' · '), team.club].filter(Boolean).join(' — ');

/**
 * What the table of the first stage is called. Once a bracket follows it, its
 * order is no longer the final one, and a plain "Classificação" would say so.
 */
export function tableTitle(tournament: Pick<FormatRules, 'format' | 'groupMode'>, matches: { stage: string }[]): string {
    if (!matches.some((m) => m.stage === 'knockout')) return 'Classificação';
    return tournament.format !== 'groups' ? 'Classificação das jornadas' : tournament.groupMode === 'barrage' ? 'Classificação das séries' : 'Classificação dos grupos';
}

/** The way of playing as it is named to people; a name that promises a consolation needs one. */
export function formatName(tournament: Pick<FormatRules, 'format' | 'consolation'> & { preset?: string }): string {
    const preset = findPreset(tournament.preset);
    if (preset.format !== tournament.format || !preset.variant) return FORMAT_LABELS[tournament.format];
    return tournament.consolation ? preset.variant : preset.variant.replace(' com consolação', '');
}

export const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

const list = (items: string[]) => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} e ${items[items.length - 1]}`);

/** The table counts wins and nothing else: the points column would only repeat them. */
export function countsWinsOnly(scoring: ScoringRules): boolean {
    return scoring.rankBy === 'points' && scoring.winPoints === 1 && scoring.drawPoints === 0 && scoring.lossPoints === 0;
}

/** "Ordem: vitórias; desempate por confronto direto, diferença de pontos e pontos marcados." */
export function orderText(scoring: ScoringRules): string {
    if (!scoring.tieBreaks) {
        return scoring.rankBy === 'scored'
            ? 'Ordem: total de pontos; desempate por vitórias, diferença de pontos e confronto direto.'
            : 'Ordem: pontos de jogo (vitória, empate, derrota); desempate por confronto direto, diferença, marcados e vitórias.';
    }
    const winsOnly = countsWinsOnly(scoring);
    const first = winsOnly ? 'vitórias' : scoring.rankBy === 'scored' ? 'total de pontos' : 'pontos de jogo (vitória, empate, derrota)';
    const rest = cleanTieBreaks(scoring.tieBreaks).filter((k) => !(winsOnly && k === 'wins') && !(scoring.rankBy === 'scored' && k === 'scored'));
    return rest.length ? `Ordem: ${first}; desempate por ${list(rest.map((k) => TIE_BREAK_TEXT[k].inline))}.` : `Ordem: ${first}.`;
}

/** How a pool with a decider is ordered: by who beat whom, so no list of tie-breaks applies. */
export const BARRAGE_TEXT = 'Em cada série: 1.º quem ganha 2 jogos, 2.º quem ganha a barragem. Passam os dois; os números servem só para consulta.';

/** The winner of the consolation is, in the whole list, below everyone who made the main bracket. */
export const MAIN_PLACES_NOTE = 'Esta lista segue o quadro principal. Os lugares da consolação e da complementar contam à parte.';

/** The question every three-way tie raises, wherever head-to-head is among the tie-breaks. */
export const TIE_OF_THREE = 'No confronto direto entre três ou mais equipas, contam primeiro só os jogos entre elas, se todas se defrontaram.';

export interface ExtraColumn { key: string; short: string; title: string; value: (row: StandingRow) => string }

/** Tie-break values worth a column of their own: only the ones this tournament uses. */
export function extraColumns(tournament: Pick<FormatRules, 'scoring' | 'format' | 'pairing'>): ExtraColumn[] {
    const swiss = tournament.format === 'rounds' && tournament.pairing === 'swiss';
    const signed = (v: number) => (v > 0 ? `+${v}` : String(v));
    const value = {
        diffNoWorst: (r: StandingRow) => signed(r.diffNoWorst),
        diffNoBest: (r: StandingRow) => signed(r.diffNoBest),
        buchholz: (r: StandingRow) => r.buchholz.toLocaleString('pt-PT'),
        buchholzFine: (r: StandingRow) => r.buchholzFine.toLocaleString('pt-PT'),
    };
    return cleanTieBreaks(tournament.scoring.tieBreaks).flatMap((key) => {
        if (!(key in value) || (key.startsWith('buchholz') && !swiss)) return [];
        const text = TIE_BREAK_TEXT[key];
        return [{ key, short: text.short ?? text.label, title: `${text.label}. ${text.hint}`, value: value[key as keyof typeof value] }];
    });
}

type Rules = FormatRules & { preset?: string; teamSize: number };

function finalStageText(rules: Rules, teams: number): string[] {
    const plan = planOf(rules, teams);
    const target = rules.scoring.targetScoreKnockout ?? rules.scoring.targetScore;
    const to = target ? ` a ${target} pontos` : '';
    if (!plan.qualified) return ['No fim, decide a classificação: não há fase final.'];
    const lines = [`Fase final com ${plan.qualified} equipas${to}${rules.redraw ? ', com novo sorteio em cada ronda' : ''}${rules.thirdPlace && plan.qualified >= 4 ? ' e jogo do 3.º lugar' : ''}.`];
    const byes = bracketSize(plan.qualified) - plan.qualified;
    if (byes) lines.push(`${plural(byes, 'equipa passa', 'equipas passam')} a primeira ronda da fase final sem jogar (${rules.format === 'groups' ? 'primeiro as que ganharam a sua série ou grupo' : 'as mais bem classificadas'}).`);
    return lines;
}

function roundsText(rules: Rules, teams: number): string[] {
    const asked = rules.roundCount ?? DEFAULT_ROUNDS;
    const rounds = Math.min(asked, maxRounds(teams));
    const target = rules.scoring.targetScore ? ` a ${rules.scoring.targetScore} pontos` : '';
    const lines = [`${plural(rounds, 'jornada', 'jornadas')} para todos, ${plural(Math.floor(teams / 2), 'jogo', 'jogos')} por jornada${target}.`];
    if (rounds < asked) lines.push(`Pediu ${asked} jornadas, mas com ${teams} equipas só cabem ${rounds} sem repetir adversários.`);
    lines.push(rules.pairing === 'swiss'
        ? 'Sistema suíço: cada jornada sorteia-se depois de acabar a anterior, entre equipas com resultados parecidos.'
        : 'Todas as jornadas ficam sorteadas já, sem ninguém repetir adversário.');
    if (teams % 2) lines.push('Número ímpar: em cada jornada uma equipa fica isenta e ganha esse jogo.');
    if ((rules.qualifiers ?? DEFAULT_QUALIFIERS) >= teams) lines.push(`Atenção: com ${teams} equipas passam todas à fase final. Reduza as apuradas em Regras.`);
    return [...lines, ...finalStageText(rules, teams)];
}

function barrageText(rules: Rules, teams: number): string[] {
    const groups = barrageGroupCount(teams);
    const threes = groups * 4 - teams;
    const fours = groups - threes;
    const sizes = [fours && plural(fours, 'série de 4', 'séries de 4'), threes && plural(threes, 'série de 3', 'séries de 3')].filter(Boolean).join(' e ');
    const lines = [`${sizes}. Quem ganha 2 jogos passa; quem ganha 1 e perde 1 decide na barragem.`];
    if (threes) lines.push('Nas séries de 3, a primeira equipa espera por quem ganhar o jogo das outras duas.');
    return [...lines, ...finalStageText(rules, teams)];
}

/** What the new formats will produce, line by line; the older ones keep the sentences they had (DrawPanel). */
export function planLines(rules: Rules, teams: number): string[] {
    const lines = rules.format === 'rounds' ? roundsText(rules, teams) : rules.format === 'groups' && rules.groupMode === 'barrage' ? barrageText(rules, teams) : [];
    const { consolation, complementary, qualified } = planOf(rules, teams);
    if (!lines.length && rules.redraw) lines.push('Os vencedores voltam a ser sorteados em cada ronda da fase a eliminar.');
    if (consolation.length) lines.push(`Consolação para ${rules.format === 'knockout' ? 'quem perde o primeiro jogo' : 'quem não passa à fase final'}, ao mesmo tempo que o quadro principal.`);
    else if (rules.consolation && qualified) lines.push(`Com ${teams} equipas não há consolação: não sobram pelo menos duas para a jogar.`);
    if (complementary.length) lines.push('Complementar para quem perde o primeiro jogo da consolação.');
    else if (consolation.length && rules.complementary) lines.push(`Com ${teams} equipas não há complementar: a consolação fica pequena de mais.`);
    return lines;
}

/** "31 jogos, cerca de 5 h 30 com 8 pistas (45 min por jogo)." */
export function timeText(rules: Rules, teams: number, perMatch: number | undefined): string {
    const plan = planOf(rules, teams);
    const { one, many } = courtNoun(rules);
    const court = one.toLowerCase();
    const minutes = durationText(durationMinutes(rules, plan, rules.tables, perMatch));
    const where = rules.tables ? `com ${plural(rules.tables, court, many)}` : `com ${many} para todos os jogos ao mesmo tempo`;
    return `${plural(totalMatches(plan), 'jogo', 'jogos')} no total, cerca de ${minutes} ${where}.`;
}

/** What happens to the matches a team leaves behind, which depends on what they decide. */
export function withdrawalText(rules: Pick<FormatRules, 'format' | 'groupMode'>): string {
    if (rules.format === 'knockout') return 'o adversário passa sem jogar.';
    if (rules.format === 'rounds') return 'os adversários ganham os jogos que faltam, como se estivessem isentos, e na fase final passam.';
    if (rules.format === 'groups' && rules.groupMode === 'barrage') return 'o adversário ganha o jogo e segue na série; na fase final, passa.';
    return `os jogos que ainda não jogou ficam anulados${rules.format === 'league' ? '' : ' e, na fase final, o adversário passa'}.`;
}

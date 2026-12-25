import { DEFAULT_QUALIFIERS, DEFAULT_ROUNDS, byeScore, findPreset, type FormatRules } from '../convex/lib/tournament/rules';
import { BARRAGE_TEXT, countsWinsOnly, orderText } from './tournamentText';

/**
 * How this tournament is played, in the words of whoever explains it by the
 * courts. Made from the rules, so the page, the TV and the sheet on the wall
 * never promise something the draw will not do. Said before the draw: who
 * goes to the consolation should not be news to anyone who lost.
 */

export interface HowToStep { title: string; text: string }

type Rules = FormatRules & { preset?: string; teamSize?: number; scoreLabel?: string };

const upTo = (points: number | undefined) => (points === undefined ? '' : ` a ${points} pontos`);

function firstStage(rules: Rules): HowToStep {
    const { scoring } = rules;
    const to = upTo(scoring.targetScore);
    if (rules.format === 'league') return { title: 'Todos contra todos', text: `Cada equipa joga com todas as outras${rules.legs === 2 ? ', duas vezes' : ''}${to}. No fim, ganha quem está em primeiro na classificação.` };
    if (rules.format === 'knockout') return { title: 'Quadro principal', text: `Jogos a eliminar${upTo(scoring.targetScoreKnockout ?? scoring.targetScore)}: quem ganha segue em frente, quem perde sai do quadro principal.` };
    if (rules.format === 'groups' && rules.groupMode === 'barrage') {
        const decider = scoring.targetScoreBarrage !== undefined && scoring.targetScoreBarrage !== scoring.targetScore ? `, um jogo${upTo(scoring.targetScoreBarrage)}` : '';
        return { title: 'Séries de 4 equipas', text: `Jogos${to}. Quem ganha 2 jogos passa. Quem ganha 1 e perde 1 decide na barragem${decider}. Passam 2 equipas por série.` };
    }
    if (rules.format === 'groups') return { title: 'Grupos', text: `Em cada grupo jogam todos contra todos${to}. Passam ${rules.qualifiersPerGroup ?? 2} por grupo.` };
    const rounds = rules.roundCount ?? DEFAULT_ROUNDS;
    const how = rules.pairing === 'swiss' ? 'Em cada jornada, jogam entre si equipas com resultados parecidos.' : 'Os adversários são sorteados e não se repetem.';
    const counts = scoring.rankBy === 'scored' ? ' Contam todos os pontos que marcar, mesmo nos jogos que perder.' : countsWinsOnly(scoring) ? ' Contam as vitórias.' : '';
    return { title: `${rounds} jornadas para todos`, text: `Jogos${to}. ${how}${counts}` };
}

function finalStage(rules: Rules): HowToStep[] {
    const qualifiers = rules.qualifiers ?? DEFAULT_QUALIFIERS;
    if (rules.format === 'league' || rules.format === 'knockout') return [];
    if (rules.format === 'rounds' && !qualifiers) return [{ title: 'Sem fase final', text: 'Depois da última jornada, a classificação decide o torneio.' }];
    const who = rules.format === 'rounds' ? `As ${qualifiers} melhores equipas jogam` : 'As equipas apuradas jogam';
    const { targetScore, targetScoreKnockout } = rules.scoring;
    return [{ title: 'Fase final', text: `${who} a eliminar${upTo(targetScoreKnockout ?? targetScore)}${rules.redraw ? ', com novo sorteio em cada ronda' : ''}.${rules.thirdPlace && !(rules.format === 'rounds' && qualifiers < 4) ? ' Quem perde as meias-finais joga pelo 3.º lugar.' : ''}` }];
}

function sideStages(rules: Rules): HowToStep[] {
    const hasFinal = rules.format !== 'league' && !(rules.format === 'rounds' && rules.qualifiers === 0);
    if (!rules.consolation || !hasFinal) return [];
    const who = rules.format === 'knockout' ? 'Quem perde o primeiro jogo' : 'Quem não passa à fase final';
    const steps = [{ title: 'Consolação', text: `${who} continua a jogar: tem um quadro só seu, com vencedor e lugares próprios.` }];
    if (rules.complementary) steps.push({ title: 'Complementar', text: 'Quem perde o primeiro jogo da consolação ainda tem um terceiro quadro para jogar.' });
    return steps;
}

/** The whole tournament in a handful of short steps, in the order they are played. */
export function howToPlay(rules: Rules): HowToStep[] {
    const steps = [firstStage(rules), ...finalStage(rules), ...sideStages(rules)];
    if (rules.format === 'groups' && rules.groupMode === 'barrage') steps.push({ title: 'Lugares na série', text: BARRAGE_TEXT });
    else if (rules.format !== 'knockout') steps.push({ title: 'Quem fica à frente', text: orderText(rules.scoring) });
    if (rules.format === 'rounds') {
        const { won, lost } = byeScore(rules.scoring);
        steps.push({ title: 'Equipas em número ímpar', text: `Em cada jornada uma equipa fica isenta e ganha esse jogo por ${won}–${lost}.` });
    }
    if (rules.timeLimitMinutes) steps.push({ title: 'Limite de tempo', text: `Cada jogo dura no máximo ${rules.timeLimitMinutes} minutos. No fim ganha quem estiver à frente.` });
    if (findPreset(rules.preset).family === 'petanca' && rules.teamSize) steps.push({ title: 'Bolas', text: rules.teamSize >= 3 ? '2 bolas por jogador.' : '3 bolas por jogador.' });
    return steps;
}

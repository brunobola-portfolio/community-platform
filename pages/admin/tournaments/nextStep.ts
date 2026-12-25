import { SIDE_LABEL, SIDE_STAGES, type FormatRules } from '../../../convex/lib/tournament/rules';
import { courtNoun, usesCalls } from '../../../utils/tournamentText';
import { currentRound, phaseFor, roundsOf, type ViewMatch, type ViewTeam } from '../../../utils/tournamentView';
import type { WorkspaceView } from './TournamentWorkspace';

export interface NextStep { step: number; text: string; action?: { label: string; view: WorkspaceView } }

type StepTournament = FormatRules & { status: 'setup' | 'running' | 'finished'; preset?: string };

/** "da 3.ª jornada", "das meias-finais", "dos quartos de final", "da final", "do 2.º jogo das séries", "da consolação", "da complementar". */
export function ofRound(label: string): string {
    const lower = label.toLowerCase();
    const side = SIDE_STAGES.map(s => SIDE_LABEL[s].toLowerCase()).find(s => lower.startsWith(s));
    if (side) return `da ${side}`;
    if (lower === 'séries · barragem') return 'das barragens';
    if (lower.startsWith('séries · ')) return `do ${lower.replace('séries · ', '')} das séries`;
    if (lower.startsWith('meias')) return `das ${lower}`;
    if (lower.startsWith('quartos') || lower.startsWith('oitavos')) return `dos ${lower}`;
    return `da ${lower}`;
}

/** What a draw waiting for the button asks of the board. */
function drawStep(tournament: StepTournament, teams: ViewTeam[], matches: ViewMatch[]): NextStep | null {
    const { draws, pending } = phaseFor(tournament, teams, matches);
    const draw = draws.find(d => d.kind !== 'consolation' && d.kind !== 'complementary') ?? (pending ? undefined : draws[0]);
    if (!draw) return null;
    if (draw.kind === 'knockout') {
        const stage = tournament.groupMode === 'barrage' ? 'Séries terminadas' : tournament.format === 'groups' ? 'Fase de grupos terminada' : 'Jornadas terminadas';
        return { step: 3, text: `${stage}. Gere a fase final: os apurados entram no quadro.`, action: { label: 'Ir para a classificação', view: 'standings' } };
    }
    const text = {
        round: `Jornada completa. Sorteie a ${draw.label}: sai dos resultados até aqui.`,
        knockoutRound: `Ronda completa. Falta sortear a seguinte: ${draw.label.toLowerCase()}.`,
        consolation: 'Falta sortear a consolação, para quem já perdeu.',
        complementary: 'Falta sortear a complementar, para quem perdeu na consolação.',
    }[draw.kind];
    return { step: 3, text, action: { label: 'Ir para o sorteio', view: 'matches' } };
}

/** The one thing to do now, in words, so nobody has to know the order by heart. */
export function nextStep(tournament: StepTournament, teams: ViewTeam[], matches: ViewMatch[]): NextStep {
    const active = teams.filter(t => !t.withdrawn).length;
    if (tournament.status === 'finished') return { step: 4, text: 'Torneio terminado. O pódio e a classificação final estão na página pública.', action: { label: 'Ver classificação', view: 'standings' } };
    if (tournament.status === 'setup') {
        if (active < 2) return { step: 1, text: 'Junte as equipas: importe as inscrições confirmadas do site ou acrescente à mão quem se inscreveu no bar.', action: { label: 'Ir para Equipas', view: 'teams' } };
        return { step: 2, text: `${active} equipas prontas. Quando estiverem todas (e os pagamentos conferidos), faça o sorteio dos jogos.`, action: { label: 'Ir para o sorteio', view: 'matches' } };
    }
    const draw = drawStep(tournament, teams, matches);
    if (draw) return draw;
    const { pending, undrawn } = phaseFor(tournament, teams, matches);
    if (!pending) return { step: 3, text: 'Todos os jogos têm resultado. Confira a classificação e termine o torneio para mostrar o pódio.' };
    const round = currentRound(roundsOf(matches, teams, tournament));
    const left = pending + undrawn;
    const verb = usesCalls(tournament) ? 'Chame os jogos e lance os resultados' : 'Lance os resultados';
    return { step: 3, text: `${verb}${round ? ` ${ofRound(round.label)}` : ''} à medida que as ${courtNoun(tournament).many} terminam. ${left === 1 ? 'Falta' : 'Faltam'} ${left} ${left === 1 ? 'jogo' : 'jogos'}${undrawn ? `, contando ${undrawn} por sortear` : ''}.`, action: { label: 'Lançar resultados', view: 'matches' } };
}

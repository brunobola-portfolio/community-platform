import React, { useState } from 'react';
import { useMutation } from 'convex/react';
import { ArrowRight, Loader2, Shuffle, Undo2 } from 'lucide-react';
import { Button } from '../../../components/ui/UIComponents';
import { api } from '../../../convex/_generated/api';
import type { Doc, Id } from '../../../convex/_generated/dataModel';
import { SIDE_LABEL } from '../../../convex/lib/tournament/rules';
import type { NextDraw } from '../../../convex/lib/tournament/phase';
import { cutoffTies, phaseFor, undoableDraw, type ViewMatch, type ViewTeam } from '../../../utils/tournamentView';
import { courtNoun } from '../../../utils/tournamentText';
import { ConfirmAction } from './ConfirmAction';
import { TieChoice } from './TieChoice';
import { useRun, type Notify } from './useRun';

interface NextDrawsProps {
    tournament: Doc<'tournaments'>;
    teams: ViewTeam[];
    matches: ViewMatch[];
    notify: Notify;
    /** The final stage is made from the table, so its button lives there; every other draw lives with the matches. */
    place: 'matches' | 'standings';
    onDrawn?: (kind: NextDraw['kind']) => void;
}

const lowered = (label: string) => label.replace(/^./, c => c.toLowerCase());
const plural = (label: string) => label.endsWith('s') || label.startsWith('Quartos') || label.startsWith('Oitavos');

function describe(draw: NextDraw, tournament: Doc<'tournaments'>): { text: string; button: string } {
    switch (draw.kind) {
        case 'round':
            return { text: `Jornada completa. A ${draw.label} junta equipas com resultados parecidos, sem repetir adversários.`, button: `Sortear a ${draw.label}` };
        case 'knockoutRound':
            return { text: 'Ronda completa. Quem ganhou volta a ser sorteado.', button: `Sortear ${plural(draw.label) ? (draw.label.startsWith('Meias') ? 'as ' : 'os ') : 'a '}${lowered(draw.label)}` };
        case 'consolation':
        case 'complementary':
            return { text: `Já se sabe quem vai à ${draw.label}: ${draw.teams} equipas. Joga-se ao mesmo tempo que o resto, nas ${courtNoun(tournament).many} que forem ficando livres.`, button: `Sortear a ${draw.label}` };
        case 'knockout':
            if (tournament.format === 'rounds') return { text: `Jornadas terminadas. Passam as ${tournament.qualifiers ?? 8} melhores (a verde). Confira a tabela e gere a fase final.`, button: 'Gerar fase final' };
            if (tournament.groupMode === 'barrage') return { text: `Séries terminadas. Passam 2 por série (a verde)${tournament.consolation ? ' e as outras vão à consolação' : ''}. Confira as tabelas e gere a fase final.`, button: 'Gerar fase final' };
            return { text: `Fase de grupos terminada. Passam ${tournament.qualifiersPerGroup ?? 2} por grupo (a verde). Confira as tabelas e gere a fase final.`, button: 'Gerar fase final' };
    }
}

/** The draws waiting for someone to press the button, and the way back when the last one was a mistake. */
export const NextDraws: React.FC<NextDrawsProps> = ({ tournament, teams, matches, notify, place, onDrawn }) => {
    const startKnockout = useMutation(api.tournamentMatches.startKnockout);
    const nextRound = useMutation(api.tournamentMatches.drawNextRound);
    const nextKnockout = useMutation(api.tournamentMatches.drawKnockoutRound);
    const sideBracket = useMutation(api.tournamentMatches.drawSideBracket);
    const undo = useMutation(api.tournamentMatches.undoDraw);
    const { busy, run } = useRun(notify);
    const [asking, setAsking] = useState(false);
    const [picks, setPicks] = useState<string[]>([]);
    if (tournament.status !== 'running') return null;

    const args = { tournamentId: tournament._id };
    const draws = phaseFor(tournament, teams, matches).draws.filter(d => (d.kind === 'knockout') === (place === 'standings'));
    const undoable = place === 'matches' ? undoableDraw(tournament, teams, matches) : null;
    const ties = place === 'standings' && draws.length ? cutoffTies(tournament, teams, matches) : [];
    // A corrected result may have undone the tie a team was chosen in
    const chosen = picks.filter(id => ties.some(t => t.teams.some(x => x.teamId === id)));
    const undecided = chosen.length < ties.reduce((sum, t) => sum + t.places, 0);

    const work = (draw: NextDraw) => {
        if (draw.kind === 'round') return run(() => nextRound(args), n => `${n}.ª jornada sorteada.`);
        if (draw.kind === 'knockoutRound') return run(() => nextKnockout(args), name => `${name}: sorteio feito.`);
        if (draw.kind === 'consolation' || draw.kind === 'complementary') return run(() => sideBracket({ ...args, side: draw.kind }), n => `${SIDE_LABEL[draw.kind]} sorteada com ${n} equipas.`);
        return run(() => startKnockout({ ...args, picks: chosen.length ? chosen as Id<'tournamentTeams'>[] : undefined }), r => `Fase final gerada com ${r.count} equipas.${r.consolation ? ` As outras ${r.consolation} vão à consolação.` : ''}`);
    };

    return (
        <>
            {draws.map(draw => {
                const { text, button } = describe(draw, tournament);
                return (
                    <div key={draw.kind} className="space-y-4 rounded-2xl border border-brand-500/40 bg-brand-500/10 p-4">
                        <TieChoice ties={ties} picks={chosen} disabled={busy} onChange={setPicks} />
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                            <p className="flex-1 text-sm text-slate-100">{text}</p>
                            <Button disabled={busy || undecided} className="min-h-11" onClick={() => void work(draw).then(r => { if (r.ok) onDrawn?.(draw.kind); })}>
                                {busy ? <Loader2 size={16} className="animate-spin" /> : draw.kind === 'knockout' ? <ArrowRight size={16} /> : <Shuffle size={16} />} {button}
                            </Button>
                        </div>
                    </div>
                );
            })}
            {undoable && (
                <div className="flex justify-end">
                    <Button size="sm" variant="ghost" className="text-amber-300 hover:text-amber-200" disabled={busy} onClick={() => setAsking(true)}><Undo2 size={14} /> Anular o último sorteio</Button>
                </div>
            )}
            {asking && undoable && (
                <ConfirmAction
                    icon={<Undo2 size={20} />}
                    eyebrow={undoable}
                    title="Anular este sorteio?"
                    description="Os jogos deste sorteio são apagados. Ainda nenhum tem resultado, e os anteriores ficam como estão."
                    confirmLabel="Anular sorteio"
                    tone="warning"
                    busy={busy}
                    onCancel={() => setAsking(false)}
                    onConfirm={() => void run(() => undo(args), label => `${label}: sorteio anulado. Pode corrigir resultados e sortear de novo.`).then(r => { if (r.ok) setAsking(false); })}
                />
            )}
        </>
    );
};

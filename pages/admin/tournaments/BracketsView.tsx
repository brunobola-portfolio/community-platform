import React from 'react';
import { BracketView } from '../../../components/tournament/BracketView';
import type { Doc } from '../../../convex/_generated/dataModel';
import { SIDE_LABEL } from '../../../convex/lib/tournament/rules';
import { sideStagesOf, type ViewMatch, type ViewTeam } from '../../../utils/tournamentView';

interface BracketsViewProps {
    tournament: Doc<'tournaments'>;
    matches: ViewMatch[];
    byId: Map<string, ViewTeam>;
}

const TITLE = 'text-sm font-bold uppercase tracking-wider text-slate-300';

/** The main bracket and, under it, those of the losers already drawn. */
export const BracketsView: React.FC<BracketsViewProps> = ({ tournament, matches, byId }) => {
    if (!matches.some(m => m.stage === 'knockout')) {
        const first = tournament.format === 'groups' ? (tournament.groupMode === 'barrage' ? ' e das séries' : ' e da fase de grupos') : tournament.format === 'rounds' ? ' e das jornadas' : '';
        return <p className="rounded-2xl border border-dashed border-white/15 p-8 text-center text-sm text-slate-400">O quadro aparece depois do sorteio{first}.</p>;
    }
    const sides = sideStagesOf(matches);
    return (
        <div className="space-y-8">
            <section className="space-y-3">
                {sides.length > 0 && <h3 className={TITLE}>Principal</h3>}
                <BracketView matches={matches} teams={byId} />
            </section>
            {sides.map(side => (
                <section key={side} className="space-y-3">
                    <h3 className={TITLE}>{SIDE_LABEL[side]}</h3>
                    <BracketView matches={matches} teams={byId} stage={side} />
                </section>
            ))}
        </div>
    );
};

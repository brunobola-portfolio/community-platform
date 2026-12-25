import React from 'react';
import { BracketView } from '../../../components/tournament/BracketView';
import type { Doc } from '../../../convex/_generated/dataModel';
import type { ViewMatch, ViewTeam } from '../../../utils/tournamentView';

interface BracketsViewProps {
    tournament: Doc<'tournaments'>;
    matches: ViewMatch[];
    byId: Map<string, ViewTeam>;
}

/** The main bracket and, when there is one, the consolation under it. */
export const BracketsView: React.FC<BracketsViewProps> = ({ tournament, matches, byId }) => {
    if (!matches.some(m => m.stage === 'knockout')) {
        const first = tournament.format === 'groups' ? ' e da fase de grupos' : tournament.format === 'rounds' ? ' e das jornadas' : '';
        return <p className="rounded-2xl border border-dashed border-white/15 p-8 text-center text-sm text-slate-400">O quadro aparece depois do sorteio{first}.</p>;
    }
    return (
        <div className="space-y-8">
            <BracketView matches={matches} teams={byId} />
            {matches.some(m => m.stage === 'consolation') && (
                <section className="space-y-3">
                    <h3 className="text-sm font-bold uppercase tracking-wider text-slate-300">Consolação</h3>
                    <BracketView matches={matches} teams={byId} stage="consolation" />
                </section>
            )}
        </div>
    );
};

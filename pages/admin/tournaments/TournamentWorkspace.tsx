import React, { useMemo, useState } from 'react';
import { ClipboardList, ListOrdered, Network, Settings2, Users } from 'lucide-react';
import { TournamentHeader } from './TournamentHeader';
import { TeamsView } from './TeamsView';
import { MatchesView } from './MatchesView';
import { StandingsView } from './StandingsView';
import { RulesView } from './RulesView';
import { BracketView } from '../../../components/tournament/BracketView';
import { cn } from '../../../utils/cn';
import { entryNoun, teamIndex, type ViewMatch, type ViewTeam } from '../../../utils/tournamentView';
import type { Doc } from '../../../convex/_generated/dataModel';
import type { Event } from '../../../types';
import type { Notify } from './useRun';

export type WorkspaceView = 'teams' | 'matches' | 'standings' | 'bracket' | 'rules';

interface TournamentWorkspaceProps {
    event: Event;
    tournament: Doc<'tournaments'>;
    teams: ViewTeam[];
    matches: ViewMatch[];
    notify: Notify;
    onOpenRegistrations: () => void;
}

function defaultView(status: Doc<'tournaments'>['status']): WorkspaceView {
    if (status === 'setup') return 'teams';
    return status === 'running' ? 'matches' : 'standings';
}

/** The tournament of one event: header with the next step, then one view at a time. */
export const TournamentWorkspace: React.FC<TournamentWorkspaceProps> = ({ event, tournament, teams, matches, notify, onOpenRegistrations }) => {
    const [view, setView] = useState<WorkspaceView>(() => defaultView(tournament.status));
    const byId = useMemo(() => teamIndex(teams), [teams]);
    const hasBracket = matches.some(m => m.stage === 'knockout') || tournament.format === 'knockout';
    const views: { id: WorkspaceView; label: string; icon: React.ElementType; badge?: string }[] = [
        { id: 'teams', label: entryNoun(tournament.teamSize).many.replace(/^./, c => c.toUpperCase()), icon: Users, badge: String(teams.filter(t => !t.withdrawn).length) },
        { id: 'matches', label: 'Jogos e resultados', icon: ClipboardList },
        { id: 'standings', label: 'Classificação', icon: ListOrdered },
        ...(hasBracket ? [{ id: 'bracket' as const, label: 'Quadro', icon: Network }] : []),
        { id: 'rules', label: 'Regras', icon: Settings2 },
    ];

    return (
        <div className="space-y-6">
            <TournamentHeader event={event} tournament={tournament} teams={teams} matches={matches} view={view} onGo={setView} notify={notify} />

            <div role="tablist" aria-label="Secções do torneio" className="no-scrollbar flex gap-1 overflow-x-auto rounded-2xl border border-white/10 bg-black/20 p-1">
                {views.map(v => (
                    <button
                        key={v.id}
                        type="button"
                        role="tab"
                        aria-selected={view === v.id}
                        onClick={() => setView(v.id)}
                        className={cn(
                            'flex shrink-0 items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium transition focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand-500',
                            view === v.id ? 'bg-brand-600 text-white shadow' : 'text-slate-400 hover:bg-white/5 hover:text-white',
                        )}
                    >
                        <v.icon size={16} aria-hidden="true" /> {v.label}
                        {v.badge !== undefined && <span className="rounded-full bg-black/30 px-2 text-xs tabular-nums">{v.badge}</span>}
                    </button>
                ))}
            </div>

            <div role="tabpanel">
                {view === 'teams' && <TeamsView event={event} tournament={tournament} teams={teams} notify={notify} onOpenRegistrations={onOpenRegistrations} onGoToDraw={() => setView('matches')} />}
                {view === 'matches' && <MatchesView tournament={tournament} teams={teams} matches={matches} byId={byId} notify={notify} onGoToTeams={() => setView('teams')} />}
                {view === 'standings' && <StandingsView tournament={tournament} teams={teams} matches={matches} byId={byId} notify={notify} onGoToBracket={() => setView('bracket')} />}
                {view === 'bracket' && (
                    matches.some(m => m.stage === 'knockout')
                        ? <BracketView matches={matches} teams={byId} />
                        : <p className="rounded-2xl border border-dashed border-white/15 p-8 text-center text-sm text-slate-400">O quadro aparece depois do sorteio{tournament.format === 'groups' ? ' e da fase de grupos' : ''}.</p>
                )}
                {view === 'rules' && <RulesView event={event} tournament={tournament} notify={notify} />}
            </div>
        </div>
    );
};

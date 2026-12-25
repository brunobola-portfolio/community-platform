import React from 'react';
import { Medal, Network, Trophy } from 'lucide-react';
import { Button } from '../../../components/ui/UIComponents';
import { StandingsTable } from '../../../components/tournament/StandingsTable';
import type { Doc } from '../../../convex/_generated/dataModel';
import { consolationWinner, podium, qualifiersOf, tables, type ViewMatch, type ViewTeam } from '../../../utils/tournamentView';
import { BARRAGE_TEXT, orderText, tableProps } from '../../../utils/tournamentText';
import { NextDraws } from './NextDraws';
import type { Notify } from './useRun';

interface StandingsViewProps {
    tournament: Doc<'tournaments'>;
    teams: ViewTeam[];
    matches: ViewMatch[];
    byId: Map<string, ViewTeam>;
    notify: Notify;
    onGoToBracket: () => void;
}

/** The live table (one per group) and, when the first stage is over, the button that builds the final one. */
export const StandingsView: React.FC<StandingsViewProps> = ({ tournament, teams, matches, byId, notify, onGoToBracket }) => {
    const groupTables = tables(tournament, teams, matches);
    const top = podium(tournament, teams, matches);
    const consolation = consolationWinner(teams, matches);
    const winners = <>{top[0] && <Podium top={top} />}{consolation && <ConsolationWinner team={consolation} />}</>;

    if (tournament.format === 'knockout') {
        return (
            <div className="space-y-4">
                {winners}
                <p className="text-sm text-slate-400">Numa eliminatória direta não há tabela: o andamento vê-se no quadro.</p>
                <Button variant="outline" onClick={onGoToBracket}><Network size={16} /> Abrir o quadro</Button>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            {winners}
            <NextDraws tournament={tournament} teams={teams} matches={matches} notify={notify} place="standings" onDrawn={onGoToBracket} />
            <p className="text-xs text-slate-500">{tournament.groupMode === 'barrage' && tournament.format === 'groups' ? BARRAGE_TEXT : orderText(tournament.scoring)}</p>
            {groupTables.map(t => (
                <section key={t.group ?? 'liga'} className="space-y-2">
                    {t.group && <h3 className="text-sm font-bold uppercase tracking-wider text-slate-300">Grupo {t.group}</h3>}
                    <StandingsTable rows={t.rows} teams={byId} {...tableProps(tournament)} qualifiers={qualifiersOf(tournament, t.group)} />
                </section>
            ))}
            {!matches.length && <p className="text-sm text-slate-400">A tabela enche-se à medida que os resultados são lançados.</p>}
        </div>
    );
};

const Podium: React.FC<{ top: (ViewTeam | undefined)[] }> = ({ top }) => (
    <div className="grid gap-3 sm:grid-cols-3">
        {top.map((team, i) => team && (
            <div key={team._id} className="flex items-center gap-3 rounded-2xl border border-amber-400/30 bg-amber-400/10 p-4">
                <Medal size={28} className={i === 0 ? 'text-amber-300' : i === 1 ? 'text-slate-300' : 'text-orange-400'} aria-hidden="true" />
                <div className="min-w-0">
                    <div className="text-xs font-bold uppercase tracking-widest text-amber-200">{i + 1}.º lugar</div>
                    <div className="truncate font-semibold text-white">{team.code} · {team.name}</div>
                </div>
            </div>
        ))}
    </div>
);

const ConsolationWinner: React.FC<{ team: ViewTeam }> = ({ team }) => (
    <p className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.03] p-4 text-sm text-slate-300">
        <Trophy size={20} className="shrink-0 text-brand-300" aria-hidden="true" /> Vencedor da consolação: <b className="text-white">{team.code} · {team.name}</b>
    </p>
);

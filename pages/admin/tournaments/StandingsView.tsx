import React from 'react';
import { Medal, Network, Trophy } from 'lucide-react';
import { Button } from '../../../components/ui/UIComponents';
import { FinalPlacings } from '../../../components/tournament/FinalPlacings';
import { StandingsTable } from '../../../components/tournament/StandingsTable';
import type { Doc } from '../../../convex/_generated/dataModel';
import { consolationWinner, cutoffTies, finalTable, isPending, podium, qualifiersOf, tables, type PodiumPlace, type ViewMatch, type ViewTeam } from '../../../utils/tournamentView';
import { BARRAGE_TEXT, TIE_OF_THREE, orderText, tableProps, tableTitle } from '../../../utils/tournamentText';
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

const SECTION_TITLE = 'text-sm font-bold uppercase tracking-wider text-slate-300';

/** The live table (one per group) and, when the first stage is over, the button that builds the final one. */
export const StandingsView: React.FC<StandingsViewProps> = ({ tournament, teams, matches, byId, notify, onGoToBracket }) => {
    const groupTables = tables(tournament, teams, matches);
    const top = podium(tournament, teams, matches);
    const consolation = consolationWinner(teams, matches);
    const barrage = tournament.format === 'groups' && tournament.groupMode === 'barrage';
    const places = finalTable(tournament, teams, matches);
    const final = places.length > 0 && (
        <section className="space-y-2">
            <h3 className={SECTION_TITLE}>Classificação final</h3>
            <FinalPlacings places={places} />
        </section>
    );
    const winners = <>{top[0] && <Podium top={top} />}{consolation && <ConsolationWinner team={consolation} />}{final}</>;

    if (tournament.format === 'knockout') {
        return (
            <div className="space-y-4">
                {winners}
                <p className="text-sm text-slate-400">Numa eliminatória direta não há tabela: o andamento vê-se no quadro.</p>
                <Button variant="outline" onClick={onGoToBracket}><Network size={16} /> Abrir o quadro</Button>
            </div>
        );
    }

    // Teams waiting for the board's choice are not through yet: no green for them
    const open = matches.some(m => m.stage === 'knockout' || isPending(m)) ? [] : cutoffTies(tournament, teams, matches);
    const sure = (group: string | undefined) => {
        const count = qualifiersOf(tournament, group);
        return count === undefined ? undefined : count - (open.find(t => t.group === group)?.places ?? 0);
    };

    return (
        <div className="space-y-6">
            {winners}
            <NextDraws tournament={tournament} teams={teams} matches={matches} notify={notify} place="standings" onDrawn={onGoToBracket} />
            <p className="text-xs text-slate-400">{barrage ? BARRAGE_TEXT : orderText(tournament.scoring)}{!barrage && tournament.scoring.tieBreaks?.includes('headToHead') && ` ${TIE_OF_THREE}`}</p>
            {groupTables.map(t => (
                <section key={t.group ?? 'liga'} className="space-y-2">
                    {(t.group || matches.some(m => m.stage === 'knockout')) && <h3 className={SECTION_TITLE}>{t.group ? `Grupo ${t.group}` : tableTitle(tournament, matches)}</h3>}
                    <StandingsTable rows={t.rows} teams={byId} {...tableProps(tournament)} qualifiers={sure(t.group)} />
                </section>
            ))}
            {!matches.length && <p className="text-sm text-slate-400">A tabela enche-se à medida que os resultados são lançados.</p>}
        </div>
    );
};

const Podium: React.FC<{ top: PodiumPlace[] }> = ({ top }) => (
    <div className="grid gap-3 sm:grid-cols-3">
        {top.map(({ team, place }) => (
            <div key={team._id} className="flex items-center gap-3 rounded-2xl border border-amber-400/30 bg-amber-400/10 p-4">
                <Medal size={28} className={place === 1 ? 'text-amber-300' : place === 2 ? 'text-slate-300' : 'text-orange-400'} aria-hidden="true" />
                <div className="min-w-0">
                    <div className="text-xs font-bold uppercase tracking-widest text-amber-200">{place}.º lugar</div>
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

import React from 'react';
import { useMutation } from 'convex/react';
import { ArrowRight, Loader2, Medal, Network } from 'lucide-react';
import { Button } from '../../../components/ui/UIComponents';
import { StandingsTable } from '../../../components/tournament/StandingsTable';
import { api } from '../../../convex/_generated/api';
import type { Doc } from '../../../convex/_generated/dataModel';
import { podium, tables, type ViewMatch, type ViewTeam } from '../../../utils/tournamentView';
import { useRun, type Notify } from './useRun';

interface StandingsViewProps {
    tournament: Doc<'tournaments'>;
    teams: ViewTeam[];
    matches: ViewMatch[];
    byId: Map<string, ViewTeam>;
    notify: Notify;
    onGoToBracket: () => void;
}

const RULE_TEXT = {
    scored: 'Ordem: total de pontos; desempate por vitórias, diferença de pontos e confronto direto.',
    points: 'Ordem: pontos de jogo (vitória, empate, derrota); desempate por confronto direto, diferença, marcados e vitórias.',
} as const;

/** The live table (one per group) and, when groups are over, the button that builds the final stage. */
export const StandingsView: React.FC<StandingsViewProps> = ({ tournament, teams, matches, byId, notify, onGoToBracket }) => {
    const startKnockout = useMutation(api.tournamentMatches.startKnockout);
    const { busy, run } = useRun(notify);
    const groupTables = tables(tournament, teams, matches);
    const top = podium(tournament, teams, matches);
    const knockoutExists = matches.some(m => m.stage === 'knockout');
    const groupsDone = tournament.format === 'groups' && !knockoutExists && matches.length > 0 && matches.every(m => m.status !== 'scheduled' && m.status !== 'postponed');

    if (tournament.format === 'knockout') {
        return (
            <div className="space-y-4">
                {top[0] && <Podium top={top} />}
                <p className="text-sm text-slate-400">Numa eliminatória direta não há tabela: o andamento vê-se no quadro.</p>
                <Button variant="outline" onClick={onGoToBracket}><Network size={16} /> Abrir o quadro</Button>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            {top[0] && <Podium top={top} />}
            {groupsDone && (
                <div className="flex flex-col gap-3 rounded-2xl border border-brand-500/40 bg-brand-500/10 p-4 sm:flex-row sm:items-center">
                    <p className="flex-1 text-sm text-slate-100">Fase de grupos terminada. Passam {tournament.qualifiersPerGroup ?? 2} por grupo (a verde). Confira as tabelas e gere a fase final.</p>
                    <Button disabled={busy} onClick={() => void run(() => startKnockout({ tournamentId: tournament._id }), r => r.ties.length ? `Fase final gerada com ${r.count} equipas. Atenção, empate absoluto (decidido por ordem alfabética): ${r.ties.join('; ')}. Se preferir um jogo de desempate, refaça o sorteio depois de o lançar.` : `Fase final gerada com ${r.count} equipas.`).then(r => { if (r.ok) onGoToBracket(); })}>
                        {busy ? <Loader2 size={16} className="animate-spin" /> : <ArrowRight size={16} />} Gerar fase final
                    </Button>
                </div>
            )}
            <p className="text-xs text-slate-500">{RULE_TEXT[tournament.scoring.rankBy]}</p>
            {groupTables.map(t => (
                <section key={t.group ?? 'liga'} className="space-y-2">
                    {t.group && <h3 className="text-sm font-bold uppercase tracking-wider text-slate-300">Grupo {t.group}</h3>}
                    <StandingsTable
                        rows={t.rows}
                        teams={byId}
                        rankBy={tournament.scoring.rankBy}
                        scoreLabel={tournament.scoreLabel}
                        qualifiers={t.group ? tournament.qualifiersPerGroup ?? 2 : undefined}
                    />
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

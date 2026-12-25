import React, { useState } from 'react';
import { useMutation } from 'convex/react';
import { ArrowRight, CheckCircle2, ExternalLink, Flag, MessageCircle, MonitorPlay, RotateCcw } from 'lucide-react';
import { Button } from '../../../components/ui/UIComponents';
import { PrintMenu } from './PrintMenu';
import { PromoButton } from '../promo/PromoButton';
import { api } from '../../../convex/_generated/api';
import type { Doc } from '../../../convex/_generated/dataModel';
import { FORMAT_LABELS, findPreset } from '../../../convex/lib/tournament/rules';
import { currentRound, progress, roundsOf, type ViewMatch, type ViewTeam } from '../../../utils/tournamentView';
import { absoluteUrl, formatEventDate, tournamentPath, whatsappShareUrl } from '../../../utils/share';
import { progressWidthClass } from '../../../utils/text';
import { cn } from '../../../utils/cn';
import type { Event } from '../../../types';
import type { WorkspaceView } from './TournamentWorkspace';
import { ConfirmAction } from './ConfirmAction';
import { useRun, type Notify } from './useRun';

interface TournamentHeaderProps {
    event: Event;
    tournament: Doc<'tournaments'>;
    teams: ViewTeam[];
    matches: ViewMatch[];
    view: WorkspaceView;
    onGo: (view: WorkspaceView) => void;
    notify: Notify;
}

const STEPS = ['Preparar', 'Equipas', 'Sorteio', 'Resultados'];

interface NextStep { step: number; text: string; action?: { label: string; view: WorkspaceView } }

/** "da 3.ª jornada", "das meias-finais", "dos quartos de final", "da final". */
function ofRound(label: string): string {
    const lower = label.toLowerCase();
    if (lower.startsWith('meias')) return `das ${lower}`;
    if (lower.startsWith('quartos') || lower.startsWith('oitavos')) return `dos ${lower}`;
    return `da ${lower}`;
}

/** The one thing to do now, in words, so nobody has to know the order by heart. */
function nextStep(tournament: Doc<'tournaments'>, teams: ViewTeam[], matches: ViewMatch[]): NextStep {
    const active = teams.filter(t => !t.withdrawn).length;
    if (tournament.status === 'finished') return { step: 4, text: 'Torneio terminado. O pódio e a classificação final estão na página pública.', action: { label: 'Ver classificação', view: 'standings' } };
    if (tournament.status === 'setup') {
        if (active < 2) return { step: 1, text: 'Junte as equipas: importe as inscrições confirmadas do site ou acrescente à mão quem se inscreveu no bar.', action: { label: 'Ir para Equipas', view: 'teams' } };
        return { step: 2, text: `${active} equipas prontas. Quando estiverem todas (e os pagamentos conferidos), faça o sorteio dos jogos.`, action: { label: 'Ir para o sorteio', view: 'matches' } };
    }
    const groupsDone = tournament.format === 'groups' && !matches.some(m => m.stage === 'knockout') && matches.every(m => m.status !== 'scheduled' && m.status !== 'postponed');
    if (groupsDone) return { step: 3, text: 'Fase de grupos terminada. Gere a fase final: os apurados entram no quadro.', action: { label: 'Ir para a classificação', view: 'standings' } };
    const round = currentRound(roundsOf(matches, teams));
    const pending = matches.filter(m => m.status === 'scheduled' || m.status === 'postponed').length;
    if (!pending) return { step: 3, text: 'Todos os jogos têm resultado. Confira a classificação e termine o torneio para mostrar o pódio.' };
    return { step: 3, text: `Lance os resultados${round ? ` ${ofRound(round.label)}` : ''} à medida que as mesas terminam. Faltam ${pending} ${pending === 1 ? 'jogo' : 'jogos'}.`, action: { label: 'Lançar resultados', view: 'matches' } };
}

export const TournamentHeader: React.FC<TournamentHeaderProps> = ({ event, tournament, teams, matches, view, onGo, notify }) => {
    const setFinished = useMutation(api.tournaments.setFinished);
    const { busy, run } = useRun(notify);
    const [confirmFinish, setConfirmFinish] = useState(false);
    const next = nextStep(tournament, teams, matches);
    const { played, total, percent } = progress(matches);
    const preset = findPreset(tournament.preset);
    const pending = matches.filter(m => m.status === 'scheduled' || m.status === 'postponed').length;
    const publicUrl = tournamentPath(event.slug);

    return (
        <section className="overflow-hidden rounded-3xl border border-white/10 bg-linear-to-br from-brand-950/50 via-slate-950/40 to-transparent">
            <div className="flex flex-col gap-4 p-5 md:flex-row md:items-start md:justify-between md:p-6">
                <div className="min-w-0">
                    <p className="text-xs font-bold uppercase tracking-widest text-brand-400">{preset.label} · {FORMAT_LABELS[tournament.format]}</p>
                    <h2 className="mt-1 truncate text-2xl font-semibold text-white">{event.title}</h2>
                    <p className="mt-1 text-sm text-slate-400">{formatEventDate(event.date)} · {event.location}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                    <Button size="sm" variant="outline" onClick={() => window.open(publicUrl, '_blank', 'noopener')} title={tournament.publicResults ? 'Abrir a página pública do torneio' : 'Página escondida: ative em Regras'}>
                        <ExternalLink size={14} /> Página pública
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => window.open(`${publicUrl}?ecra=1`, '_blank', 'noopener')} title="Classificação em letra grande para o televisor ou projetor">
                        <MonitorPlay size={14} /> Ecrã do pavilhão
                    </Button>
                    {tournament.publicResults && (
                        <Button size="sm" variant="outline" onClick={() => window.open(whatsappShareUrl(`Jogos e classificação ao vivo: ${event.title}`, absoluteUrl(publicUrl)), '_blank', 'noopener')} title="Enviar o link da classificação para um grupo do WhatsApp">
                            <MessageCircle size={14} /> WhatsApp
                        </Button>
                    )}
                    <PromoButton event={event} />
                    <PrintMenu event={event} tournament={tournament} teams={teams} matches={matches} notify={notify} />
                </div>
            </div>

            {(event.status === 'draft' || !tournament.publicResults) && (
                <p role="status" className="mx-5 mb-4 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-100 md:mx-6">
                    {event.status === 'draft'
                        ? <>O evento está em <b>rascunho</b>: a página pública, o ecrã do pavilhão e o link do WhatsApp só funcionam depois de o publicar em <b>Eventos</b>.</>
                        : <>A classificação ao vivo está escondida do site. Para o ecrã do pavilhão e os telemóveis, ative-a em <b>Regras</b>.</>}
                </p>
            )}
            <ol className="grid grid-cols-4 border-y border-white/10 bg-black/20" aria-label="Etapas do torneio">
                {STEPS.map((label, i) => {
                    const done = i < next.step || tournament.status === 'finished';
                    const current = i === next.step && tournament.status !== 'finished';
                    return (
                        <li key={label} aria-current={current ? 'step' : undefined} className={cn('flex items-center justify-center gap-2 px-2 py-3 text-xs font-medium sm:text-sm', current ? 'text-white' : done ? 'text-emerald-400' : 'text-slate-500')}>
                            {done ? <CheckCircle2 size={16} aria-hidden="true" /> : <span className={cn('flex h-5 w-5 items-center justify-center rounded-full border text-[11px]', current ? 'border-brand-400 bg-brand-500 text-white' : 'border-slate-600')}>{i + 1}</span>}
                            <span className="hidden sm:inline">{label}</span>
                        </li>
                    );
                })}
            </ol>

            <div className="flex flex-col gap-4 p-5 md:flex-row md:items-center md:p-6">
                <div className="flex-1">
                    <p className="text-sm text-slate-200">{next.text}</p>
                    {total > 0 && (
                        <div className="mt-3 flex items-center gap-3">
                            <div className="h-2 flex-1 overflow-hidden rounded-full bg-white/10" role="progressbar" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} aria-label="Jogos com resultado">
                                <div className={cn('h-full rounded-full bg-linear-to-r from-brand-500 to-emerald-400', progressWidthClass(percent))} />
                            </div>
                            <span className="text-xs tabular-nums text-slate-400">{played}/{total} jogos</span>
                        </div>
                    )}
                </div>
                <div className="flex flex-wrap gap-2">
                    {next.action && next.action.view !== view && <Button size="sm" onClick={() => onGo(next.action!.view)}>{next.action.label} <ArrowRight size={14} /></Button>}
                    {tournament.status === 'running' && !pending && total > 0 && !(tournament.format === 'groups' && !matches.some(m => m.stage === 'knockout')) && (
                        <Button size="sm" disabled={busy} onClick={() => setConfirmFinish(true)}>
                            <Flag size={14} /> Terminar torneio
                        </Button>
                    )}
                    {tournament.status === 'finished' && (
                        <Button size="sm" variant="ghost" disabled={busy} onClick={() => void run(() => setFinished({ id: tournament._id, finished: false }), 'Torneio reaberto para correções.')}>
                            <RotateCcw size={14} /> Reabrir
                        </Button>
                    )}
                </div>
            </div>
            {confirmFinish && (
                <ConfirmAction
                    icon={<Flag size={20} />}
                    eyebrow="Fecho"
                    title="Terminar o torneio?"
                    description="A classificação fica final e o pódio aparece na página pública e no televisor."
                    confirmLabel="Terminar e mostrar o pódio"
                    busy={busy}
                    onCancel={() => setConfirmFinish(false)}
                    onConfirm={() => void run(() => setFinished({ id: tournament._id, finished: true }), 'Torneio terminado. O pódio já aparece na página pública.').then(r => { if (r.ok) setConfirmFinish(false); })}
                >
                    <p className="text-sm text-slate-400">Se faltar corrigir alguma coisa, <b className="text-slate-200">Reabrir</b> volta atrás.</p>
                </ConfirmAction>
            )}
        </section>
    );
};

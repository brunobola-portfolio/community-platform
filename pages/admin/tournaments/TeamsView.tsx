import React, { useMemo, useState } from 'react';
import { useMutation } from 'convex/react';
import { AlertTriangle, ArrowRight, BadgeCheck, CircleDollarSign, Download, Undo2, UserMinus, UserPlus, Users } from 'lucide-react';
import { Badge, Button } from '../../../components/ui/UIComponents';
import { EntityList } from '../components/EntityList';
import { DeleteConfirmDialog } from '../components/DeleteConfirmDialog';
import { TeamModal } from './TeamModal';
import { ConfirmAction } from './ConfirmAction';
import { TeamWarnings } from './TeamWarnings';
import { api } from '../../../convex/_generated/api';
import type { Doc, Id } from '../../../convex/_generated/dataModel';
import { eventFeePerPlayer, type ViewTeam } from '../../../utils/tournamentView';
import type { ListFilter, ListSort } from '../../../hooks/useAdminList';
import type { Event } from '../../../types';
import { useRun, type Notify } from './useRun';

interface TeamsViewProps {
    event: Event;
    tournament: Doc<'tournaments'>;
    teams: ViewTeam[];
    notify: Notify;
    onOpenRegistrations: () => void;
    onGoToDraw: () => void;
}

const FILTERS: ListFilter<ViewTeam>[] = [
    { key: 'all', label: 'Todas', predicate: () => true },
    { key: 'unpaid', label: 'Por pagar', predicate: t => !t.paid && !t.withdrawn },
    { key: 'paid', label: 'Pagas', predicate: t => Boolean(t.paid) },
    { key: 'withdrawn', label: 'Desistências', predicate: t => Boolean(t.withdrawn) },
];

const SORTS: ListSort<ViewTeam>[] = [
    { key: 'code', label: 'Por letra', compare: (a, b) => a.code.length - b.code.length || a.code.localeCompare(b.code) },
    { key: 'name', label: 'Nome A–Z', compare: (a, b) => a.name.localeCompare(b.name, 'pt') },
];

/** What happens to the matches a team leaves behind depends on what they decide. */
function withdrawalText(format: Doc<'tournaments'>['format']): string {
    if (format === 'rounds') return 'os adversários ganham os jogos que faltam, como se estivessem isentos, e nas eliminatórias passam.';
    return `os jogos que ainda não jogou ficam anulados${format === 'league' ? '' : ' e, nas eliminatórias, o adversário passa'}.`;
}

const euros = (value: number) => value.toLocaleString('pt-PT', { style: 'currency', currency: 'EUR' });

/**
 * Who plays. Confirmed registrations come in with one click; people who
 * signed up at the bar are added by hand. Payments are ticked here, on the
 * day, and the totals say how much should be in the box.
 */
export const TeamsView: React.FC<TeamsViewProps> = ({ event, tournament, teams, notify, onOpenRegistrations, onGoToDraw }) => {
    const importRegistrations = useMutation(api.tournamentTeams.importRegistrations);
    const updateTeam = useMutation(api.tournamentTeams.update);
    const updateTournament = useMutation(api.tournaments.updateSettings);
    const removeTeam = useMutation(api.tournamentTeams.remove);
    const setWithdrawn = useMutation(api.tournamentTeams.setWithdrawn);
    const { busy, run } = useRun(notify);
    const [editing, setEditing] = useState<ViewTeam | 'new' | null>(null);
    const [toRemove, setToRemove] = useState<ViewTeam | null>(null);
    const [toWithdraw, setToWithdraw] = useState<ViewTeam | null>(null);
    const setup = tournament.status === 'setup';
    const fee = tournament.feePerPlayer ?? 0;
    // The event's price may change after the tournament was prepared; the box totals must not go stale silently
    const eventFee = eventFeePerPlayer(event.entryPrice, event.teamSize, tournament.teamSize);
    const feeMismatch = eventFee !== undefined && eventFee !== fee;

    const money = useMemo(() => {
        const active = teams.filter(t => !t.withdrawn);
        // A team still missing a name owes the full team fee all the same
        const perTeam = (t: ViewTeam) => fee * Math.max(tournament.teamSize, t.players.length, 1);
        return {
            active: active.length,
            paid: active.filter(t => t.paid).length,
            // A team that paid and then withdrew still counts: the money is in the box
            expected: teams.filter(t => !t.withdrawn || t.paid).reduce((sum, t) => sum + perTeam(t), 0),
            received: teams.filter(t => t.paid).reduce((sum, t) => sum + perTeam(t), 0),
        };
    }, [teams, fee, tournament.teamSize]);

    const clubs = useMemo(() => [...new Set(teams.map(t => t.club).filter((c): c is string => Boolean(c)))].sort((a, b) => a.localeCompare(b, 'pt')), [teams]);

    const doImport = () => void run(() => importRegistrations({ tournamentId: tournament._id }), r => {
        const added = r.added === 0 ? 'Não havia inscrições confirmadas por importar.' : `${r.added} ${r.added === 1 ? 'equipa importada' : 'equipas importadas'}.`;
        return r.pending ? `${added} Há ${r.pending} por confirmar em Inscrições.` : added;
    });

    return (
        <div className="space-y-5">
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                {[
                    { label: 'Equipas', value: money.active, icon: Users },
                    { label: 'Pagas', value: `${money.paid}/${money.active}`, icon: BadgeCheck },
                    { label: 'Recebido', value: euros(money.received), icon: CircleDollarSign },
                    { label: 'Em falta', value: euros(Math.max(0, money.expected - money.received)), icon: CircleDollarSign, warn: money.expected > money.received },
                ].map(s => (
                    <div key={s.label} className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                        <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-widest text-slate-400"><s.icon size={14} aria-hidden="true" /> {s.label}</div>
                        <div className={`mt-1 text-2xl font-semibold tabular-nums ${s.warn ? 'text-amber-300' : 'text-white'}`}>{s.value}</div>
                    </div>
                ))}
            </div>
            {feeMismatch && (
                <div role="status" className="flex flex-col gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-100 md:flex-row md:items-center">
                    <AlertTriangle size={18} aria-hidden="true" className="shrink-0 text-amber-300" />
                    <p className="flex-1">O evento cobra <b>{euros(event.entryPrice ?? 0)}</b> por {(event.teamSize ?? 1) >= 2 ? 'equipa' : 'pessoa'}, mas os totais estão a contar <b>{euros(fee)}</b> por jogador.</p>
                    <Button size="sm" variant="outline" disabled={busy} onClick={() => void run(() => updateTournament({ id: tournament._id, feePerPlayer: eventFee }), `Valor atualizado: ${euros(eventFee)} por jogador.`)}>Usar o preço do evento</Button>
                </div>
            )}
            <TeamWarnings teams={teams} setup={setup} />
            {!fee && !feeMismatch && <p className="text-xs text-slate-500">Sem valor de inscrição definido: os totais aparecem quando o indicar em Regras (ou no preço do evento).</p>}

            <div className="flex flex-col gap-3 rounded-2xl border border-white/10 bg-white/[0.03] p-4 md:flex-row md:items-center">
                <p className="flex-1 text-sm text-slate-300">
                    {setup
                        ? <>Importe as inscrições <b>confirmadas</b> do site ({event.currentParticipants ?? 0} no evento) ou acrescente à mão quem se inscreveu por telefone ou no bar. Pode repetir a importação: ninguém entra duas vezes.</>
                        : <>O sorteio já foi feito. Nomes, jogadores e pagamentos podem ser corrigidos; quem sair a meio fica como <b>desistência</b>.</>}
                </p>
                <div className="flex flex-wrap gap-2">
                    <Button size="sm" variant="ghost" onClick={onOpenRegistrations}>Ver inscrições</Button>
                    {setup && <Button size="sm" variant="outline" disabled={busy} onClick={doImport}><Download size={14} /> Importar inscrições</Button>}
                    {setup && <Button size="sm" onClick={() => setEditing('new')}><UserPlus size={14} /> Adicionar equipa</Button>}
                </div>
            </div>

            <EntityList<ViewTeam>
                items={teams}
                getKey={t => t._id}
                getTitle={t => `${t.code} · ${t.name}`}
                getSubtitle={t => [t.players.join(', '), t.club].filter(Boolean).join(' — ')}
                getStatus={t => <TeamStatus team={t} size={tournament.teamSize} />}
                search={t => `${t.code} ${t.name} ${t.players.join(' ')} ${t.club ?? ''} ${t.phone ?? ''}`}
                filters={FILTERS}
                sorts={SORTS}
                searchPlaceholder="Pesquisar por letra, equipa, jogador ou clube"
                noun={['equipa', 'equipas']}
                columns={[
                    { header: 'Letra', cell: t => <span className="rounded-md bg-brand-500/15 px-2 py-0.5 font-mono font-bold text-brand-300">{t.code}</span> },
                    { header: 'Equipa', cell: t => <div><div className="font-medium text-white">{t.name}</div><div className="text-xs text-slate-400">{t.players.join(' · ')}</div></div> },
                    ...(clubs.length ? [{ header: 'Clube', cell: (t: ViewTeam) => <span className="text-slate-300">{t.club ?? '—'}</span> }] : []),
                    ...(tournament.format === 'groups' && !setup ? [{ header: 'Grupo', cell: (t: ViewTeam) => <span className="text-slate-300">{t.group ?? '—'}</span> }] : []),
                    { header: 'Telemóvel', cell: t => <span className="tabular-nums text-slate-400">{t.phone || '—'}</span> },
                    { header: 'Estado', cell: t => <TeamStatus team={t} size={tournament.teamSize} /> },
                ]}
                extraActions={t => (
                    <>
                        <Button size="sm" variant="ghost" disabled={busy} aria-label={t.paid ? `Marcar ${t.name} como por pagar` : `Marcar ${t.name} como paga`} className={t.paid ? 'text-slate-400' : 'text-emerald-400 hover:text-emerald-300'} onClick={() => void run(() => updateTeam({ id: t._id as Id<'tournamentTeams'>, paid: !t.paid }), t.paid ? `${t.name}: pagamento retirado.` : `${t.name}: paga.`)}>
                            <CircleDollarSign size={16} /> {t.paid ? 'Tirar pago' : 'Pagou'}
                        </Button>
                        {!setup && (
                            <Button size="sm" variant="ghost" disabled={busy} className="text-amber-300 hover:text-amber-200" onClick={() => (t.withdrawn ? void run(() => setWithdrawn({ id: t._id as Id<'tournamentTeams'>, withdrawn: false }), `${t.name} voltou ao torneio.`) : setToWithdraw(t))}>
                                {t.withdrawn ? <><Undo2 size={16} /> Voltou</> : <><UserMinus size={16} /> Desistiu</>}
                            </Button>
                        )}
                    </>
                )}
                onEdit={t => setEditing(t)}
                onDelete={t => (setup ? setToRemove(t) : notify('Depois do sorteio não se apagam equipas: use «Desistiu».', 'info'))}
                emptyIcon={Users}
                emptyTitle="Ainda não há equipas"
                emptyDescription="Importe as inscrições confirmadas ou acrescente a primeira equipa à mão."
                onCreate={setup ? () => setEditing('new') : undefined}
                createLabel="Adicionar equipa"
            />

            {setup && money.active >= 2 && (
                <div className="flex justify-end">
                    <Button onClick={onGoToDraw}>Equipas fechadas: fazer o sorteio <ArrowRight size={16} /></Button>
                </div>
            )}

            {editing && <TeamModal tournament={tournament} team={editing === 'new' ? undefined : editing} clubs={clubs} notify={notify} onClose={() => setEditing(null)} />}
            {toWithdraw && (
                <ConfirmAction
                    icon={<UserMinus size={20} />}
                    eyebrow="Desistência"
                    title={`A equipa ${toWithdraw.code} desistiu?`}
                    description={`${toWithdraw.name}: ${withdrawalText(tournament.format)} Os resultados já lançados contam.`}
                    confirmLabel="Registar desistência"
                    tone="warning"
                    busy={busy}
                    onCancel={() => setToWithdraw(null)}
                    onConfirm={() => { const team = toWithdraw; void run(() => setWithdrawn({ id: team._id as Id<'tournamentTeams'>, withdrawn: true }), `${team.name} desistiu: os jogos por disputar ${tournament.format === 'rounds' ? 'contam como ganhos para os adversários' : 'ficam anulados'}.`).then(r => { if (r.ok) setToWithdraw(null); }); }}
                >
                    <p className="text-sm text-slate-400">Se foi engano, <b className="text-slate-200">Voltou</b> repõe os jogos enquanto a fase final não estiver gerada.</p>
                </ConfirmAction>
            )}
            {toRemove && (
                <DeleteConfirmDialog
                    deleteConfirm={{ type: 'team', id: toRemove._id, title: `a equipa ${toRemove.code} · ${toRemove.name}` }}
                    isDeleting={busy}
                    onCancel={() => setToRemove(null)}
                    onConfirm={() => { const id = toRemove._id as Id<'tournamentTeams'>; setToRemove(null); void run(() => removeTeam({ id }), 'Equipa apagada.'); }}
                />
            )}
        </div>
    );
};

const TeamStatus: React.FC<{ team: ViewTeam; size: number }> = ({ team, size }) => (
    <span className="inline-flex flex-wrap gap-1.5">
        {team.withdrawn
            ? <Badge className="border-red-500/20 bg-red-500/10 text-red-300">Desistiu</Badge>
            : team.paid
                ? <Badge className="border-emerald-500/20 bg-emerald-500/10 text-emerald-400">Paga</Badge>
                : <Badge className="border-amber-500/20 bg-amber-500/10 text-amber-300">Por pagar</Badge>}
        {team.players.length < size && !team.withdrawn && <Badge className="border-amber-500/20 bg-amber-500/10 text-amber-300" title="Edite a equipa para acrescentar o nome">Falta jogador</Badge>}
        {team.registrationId && <Badge className="border-white/10 bg-white/5 text-slate-300" title="Importada do separador Inscrições">Inscrição</Badge>}
    </span>
);

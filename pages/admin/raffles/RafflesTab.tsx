import React, { useState } from 'react';
import { useMutation, useQuery } from 'convex/react';
import { Gift, Loader2, Plus, Trash2 } from 'lucide-react';
import { Badge, Button } from '../../../components/ui/UIComponents';
import { EntityList } from '../components/EntityList';
import { ConfirmAction } from '../tournaments/ConfirmAction';
import { useRun } from '../tournaments/useRun';
import { api } from '../../../convex/_generated/api';
import type { Id } from '../../../convex/_generated/dataModel';
import type { ListFilter, ListSort } from '../../../hooks/useAdminList';
import type { ToastState } from '../types';
import { formatEventDate } from '../../../utils/share';
import { formatMoney, phaseLabel, plural } from '../../../utils/raffleView';
import { amount } from '../../../convex/lib/raffles/totals';
import { RaffleFormModal } from './RaffleFormModal';
import { hasReason, ReasonField } from './ReasonField';
import { RaffleWorkspace } from './RaffleWorkspace';
import type { RaffleSummary } from './types';

interface RafflesTabProps {
    notify: (message: string, type?: ToastState['type']) => void;
}

const FILTERS: ListFilter<RaffleSummary>[] = [
    { key: 'all', label: 'Todos', predicate: () => true },
    { key: 'open', label: 'Abertos', predicate: r => r.status === 'open' },
    { key: 'draft', label: 'Rascunhos', predicate: r => r.status === 'draft' },
    { key: 'drawn', label: 'Sorteados', predicate: r => r.status === 'drawn' },
];
const SORTS: ListSort<RaffleSummary>[] = [
    { key: 'recent', label: 'Mais recentes', compare: () => 0 },
    { key: 'date', label: 'Data do sorteio', compare: (a, b) => (a.drawDate ?? '9').localeCompare(b.drawDate ?? '9') },
];

const StatusBadge: React.FC<{ raffle: RaffleSummary }> = ({ raffle }) => (
    <Badge className={raffle.status === 'open' ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300' : raffle.status === 'cancelled' ? 'border-red-500/30 bg-red-500/10 text-red-300' : undefined}>
        {phaseLabel(raffle.status, raffle.drawnCount)}
    </Badge>
);

const soldText = (r: RaffleSummary) => `${r.soldCount} de ${r.ticketCount} vendidos`;

/** Prize draws: the list, a short form to create one, and the workspace to sell and draw. */
export const RafflesTab: React.FC<RafflesTabProps> = ({ notify }) => {
    const raffles = useQuery(api.raffles.list);
    const remove = useMutation(api.raffles.remove);
    const { busy, run } = useRun(notify);
    const [openId, setOpenId] = useState<Id<'raffles'> | null>(null);
    const [creating, setCreating] = useState(false);
    const [removing, setRemoving] = useState<RaffleSummary | null>(null);
    const [reason, setReason] = useState('');
    const [missing, setMissing] = useState(false);

    if (raffles === undefined) return <div className="flex justify-center py-20 text-slate-400"><Loader2 className="animate-spin" aria-label="A carregar" /></div>;
    if (openId) return <RaffleWorkspace key={openId} id={openId} notify={notify} onBack={() => setOpenId(null)} />;

    const closeRemove = () => { setRemoving(null); setReason(''); setMissing(false); };
    const confirmRemove = async (raffle: RaffleSummary) => {
        if (raffle.drawnCount > 0 && !hasReason(reason)) { setMissing(true); return; }
        const result = await run(() => remove({ id: raffle._id, discardTickets: true, ...(raffle.drawnCount > 0 ? { reason } : {}) }), `«${raffle.title}» foi apagado.`);
        if (result.ok) closeRemove();
    };

    return (
        <div className="space-y-4">
            {raffles.length > 0 && <div className="flex justify-end"><Button onClick={() => setCreating(true)}><Plus size={16} /> Novo sorteio</Button></div>}
            <EntityList<RaffleSummary>
                items={raffles}
                getKey={r => r._id}
                getTitle={r => r.title}
                getSubtitle={r => `${soldText(r)}${r.drawDate ? ` · ${formatEventDate(r.drawDate)}` : ''}`}
                getImage={r => r.imageUrl ?? undefined}
                getStatus={r => <StatusBadge raffle={r} />}
                search={r => r.title}
                filters={FILTERS}
                sorts={SORTS}
                searchPlaceholder="Pesquisar sorteios pelo nome"
                noun={['sorteio', 'sorteios']}
                columns={[
                    { header: 'Sorteio', className: 'max-w-sm', cell: r => <button type="button" onClick={() => setOpenId(r._id)} className="block max-w-full truncate rounded-sm text-left font-medium text-white hover:text-brand-300 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand-500">{r.title}<span className="block text-xs font-normal text-slate-400">{plural(r.prizeCount, 'prémio', 'prémios')}</span></button> },
                    { header: 'Estado', cell: r => <StatusBadge raffle={r} /> },
                    { header: 'Números', cell: r => <span className="tabular-nums text-slate-300">{soldText(r)}</span> },
                    { header: 'Recebido', cell: r => <span className="tabular-nums text-slate-300">{r.ticketPrice ? formatMoney(amount(r.paidCount, r.ticketPrice)) : 'Grátis'}</span> },
                    { header: 'Dia do sorteio', cell: r => <span className="text-slate-400">{r.drawDate ? formatEventDate(r.drawDate) : 'Por marcar'}</span> },
                ]}
                onEdit={r => setOpenId(r._id)}
                editLabel="Abrir"
                onDelete={setRemoving}
                emptyIcon={Gift}
                emptyTitle="Ainda não há sorteios"
                emptyDescription="Crie o sorteio, venda os números no telemóvel e sorteie no dia, com o resultado no ecrã da sala."
                onCreate={() => setCreating(true)}
                createLabel="Criar o primeiro sorteio"
            />
            {creating && <RaffleFormModal notify={notify} onClose={() => setCreating(false)} onSaved={id => { setCreating(false); setOpenId(id); }} />}
            {removing && (
                <ConfirmAction
                    icon={<Trash2 size={20} />}
                    eyebrow="Apagar"
                    title={`Apagar «${removing.title}»?`}
                    description={removing.soldCount ? `Apaga também os ${plural(removing.soldCount, 'número vendido', 'números vendidos')}, com nomes e pagamentos${removing.drawnCount ? ', e os resultados' : ''}. Não há volta atrás.` : 'O sorteio desaparece do backoffice. Não há volta atrás.'}
                    confirmLabel="Apagar"
                    tone="danger"
                    busy={busy}
                    onCancel={closeRemove}
                    onConfirm={() => void confirmRemove(removing)}
                >
                    {removing.soldCount > 0 && <p className="text-sm text-slate-400">Se precisar das contas, abra o sorteio e use primeiro <b className="text-slate-200">Exportar (Excel)</b> em <b className="text-slate-200">Contas</b>.</p>}
                    {removing.drawnCount > 0 && <div className="mt-4"><ReasonField value={reason} onChange={setReason} missing={missing} placeholder="Ex.: era um sorteio de teste" /></div>}
                </ConfirmAction>
            )}
        </div>
    );
};

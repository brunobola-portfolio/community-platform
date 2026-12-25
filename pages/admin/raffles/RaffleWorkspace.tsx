import React, { useState } from 'react';
import { useQuery } from 'convex/react';
import { ArrowLeft, Gift, Grid3x3, HandCoins, Loader2, Wallet } from 'lucide-react';
import { Button } from '../../../components/ui/UIComponents';
import { api } from '../../../convex/_generated/api';
import type { Id } from '../../../convex/_generated/dataModel';
import { cn } from '../../../utils/cn';
import type { Notify } from '../tournaments/useRun';
import { DrawView } from './DrawView';
import { NumbersView } from './NumbersView';
import { RaffleFormModal } from './RaffleFormModal';
import { RaffleHeader } from './RaffleHeader';
import { TotalsView } from './TotalsView';
import { UnpaidView } from './UnpaidView';
import type { AdminRaffle } from './types';

export type RaffleTabId = 'numbers' | 'unpaid' | 'totals' | 'draw';

interface RaffleWorkspaceProps {
    id: Id<'raffles'>;
    notify: Notify;
    onBack: () => void;
}

const isDrawing = (r: AdminRaffle) => r.status === 'drawn' || r.prizes.some(p => p.winningNumber !== undefined);

/** One raffle: the header says what to do next, then one view at a time. */
export const RaffleWorkspace: React.FC<RaffleWorkspaceProps> = ({ id, notify, onBack }) => {
    const raffle = useQuery(api.raffles.get, { id });
    const [picked, setPicked] = useState<RaffleTabId | null>(null);
    const [editing, setEditing] = useState(false);
    const [seller, setSeller] = useState('');
    const back = <button type="button" onClick={onBack} className="inline-flex h-11 items-center gap-1.5 rounded-xl px-2 text-sm text-slate-400 hover:text-white focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand-500"><ArrowLeft size={16} /> Todos os sorteios</button>;

    if (raffle === undefined) return <div className="flex justify-center py-20 text-slate-400"><Loader2 className="animate-spin" aria-label="A carregar" /></div>;
    if (raffle === null) {
        return (
            <div className="space-y-4">
                {back}
                <p className="rounded-2xl border border-dashed border-white/15 p-8 text-center text-sm text-slate-400">Este sorteio já não existe ou é de um clube a que não tem acesso.</p>
                <div className="text-center"><Button variant="outline" onClick={onBack}>Voltar à lista</Button></div>
            </div>
        );
    }

    const unpaidCount = raffle.ticketPrice > 0 ? raffle.soldCount - raffle.paidCount : 0;
    const views: { id: RaffleTabId; label: string; icon: React.ElementType; badge?: number }[] = [
        { id: 'numbers', label: 'Números', icon: Grid3x3, badge: raffle.soldCount },
        ...(raffle.ticketPrice > 0 ? [{ id: 'unpaid' as const, label: 'Por pagar', icon: HandCoins, badge: unpaidCount }] : []),
        { id: 'totals', label: 'Contas', icon: Wallet },
        { id: 'draw', label: 'Sorteio', icon: Gift },
    ];
    // Until somebody picks a tab it follows the raffle: selling first, results after the draw
    const chosen = picked ?? (isDrawing(raffle) ? 'draw' : 'numbers');
    const view = views.some(v => v.id === chosen) ? chosen : 'numbers';

    return (
        <div className="space-y-6">
            {back}
            <RaffleHeader raffle={raffle} view={view} onGo={setPicked} onEdit={() => setEditing(true)} notify={notify} />
            <div role="tablist" aria-label="Secções do sorteio" className="no-scrollbar flex gap-1 overflow-x-auto rounded-2xl border border-white/10 bg-black/20 p-1">
                {views.map(v => (
                    <button
                        key={v.id}
                        type="button"
                        role="tab"
                        aria-selected={view === v.id}
                        onClick={() => setPicked(v.id)}
                        className={cn(
                            'flex h-11 shrink-0 items-center gap-2 rounded-xl px-4 text-sm font-medium transition focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand-500',
                            view === v.id ? 'bg-brand-600 text-white shadow' : 'text-slate-400 hover:bg-white/5 hover:text-white',
                        )}
                    >
                        <v.icon size={16} aria-hidden="true" /> {v.label}
                        {!!v.badge && <span className="rounded-full bg-black/30 px-2 text-xs tabular-nums">{v.badge}</span>}
                    </button>
                ))}
            </div>
            <div role="tabpanel">
                {view === 'numbers' && <NumbersView raffle={raffle} memory={{ seller, setSeller }} notify={notify} />}
                {view === 'unpaid' && <UnpaidView raffle={raffle} notify={notify} />}
                {view === 'totals' && <TotalsView raffle={raffle} notify={notify} />}
                {view === 'draw' && <DrawView raffle={raffle} notify={notify} />}
            </div>
            {editing && <RaffleFormModal raffle={raffle} notify={notify} onClose={() => setEditing(false)} onSaved={() => setEditing(false)} />}
        </div>
    );
};

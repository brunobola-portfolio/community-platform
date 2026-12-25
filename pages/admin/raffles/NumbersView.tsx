import React, { useMemo, useState } from 'react';
import { useQuery } from 'convex/react';
import { ChevronLeft, ChevronRight, ListChecks, Loader2, Search, ShoppingBag, X } from 'lucide-react';
import { Button } from '../../../components/ui/UIComponents';
import { AdminSelect } from '../components/AdminSelect';
import { STD_INPUT_CLASS } from '../constants';
import { api } from '../../../convex/_generated/api';
import { formatNumbers, inRange, MAX_PER_SALE } from '../../../convex/lib/raffles/numbers';
import { amount, type TicketRow } from '../../../convex/lib/raffles/totals';
import { useDebouncedValue } from '../../../hooks/useDebouncedValue';
import { blockOf, blocks, formatMoney, plural } from '../../../utils/raffleView';
import { cn } from '../../../utils/cn';
import type { Notify } from '../tournaments/useRun';
import { BulkModal } from './BulkModal';
import { NumberGrid } from './NumberGrid';
import { SellModal } from './SellModal';
import { TicketModal } from './TicketModal';
import { TicketResults } from './TicketResults';
import type { AdminRaffle, SellerMemory } from './types';

interface NumbersViewProps {
    raffle: AdminRaffle;
    memory: SellerMemory;
    notify: Notify;
}

const NONE: ReadonlySet<number> = new Set();
const PAGER = 'h-12 w-12 shrink-0 rounded-xl p-0';

/** Selling at the table: tap the numbers, tap "Vender", write the name. */
export const NumbersView: React.FC<NumbersViewProps> = ({ raffle, memory, notify }) => {
    const pages = blocks(raffle);
    const [index, setIndex] = useState(0);
    const [selected, setSelected] = useState<ReadonlySet<number>>(NONE);
    const [query, setQuery] = useState('');
    const [selling, setSelling] = useState<'picked' | 'many' | null>(null);
    const [bulk, setBulk] = useState(false);
    const [open, setOpen] = useState<TicketRow | null>(null);
    const text = useDebouncedValue(query.trim());
    const block = pages[Math.min(index, pages.length - 1)];
    const tickets = useQuery(api.raffleTickets.page, { raffleId: raffle._id, ...block });
    const sold = useMemo(() => new Map((tickets ?? []).map(t => [t.number, t])), [tickets]);
    const canSell = raffle.salesProblem === null;
    // Somebody else may have sold a picked number meanwhile: it leaves the selection as soon as the grid knows
    const picked = [...selected].filter(n => !sold.has(n)).sort((a, b) => a - b);

    const toggle = (n: number) => {
        const next = new Set(picked);
        if (next.has(n)) next.delete(n);
        else if (next.size >= MAX_PER_SALE) { notify(`Venda no máximo ${MAX_PER_SALE} números de cada vez.`, 'info'); return; }
        else next.add(n);
        setSelected(next);
    };
    const showNumber = (n: number) => { setIndex(blockOf(raffle, n)); setQuery(''); };
    const typed = /^\d+$/.test(text) && inRange(raffle, Number(text)) ? Number(text) : undefined;

    return (
        <div className="space-y-4">
            {raffle.salesProblem && <p role="status" className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-100">{raffle.salesProblem}</p>}
            <div className="flex flex-col gap-3 lg:flex-row">
                <div className="relative flex-1">
                    <Search size={18} aria-hidden="true" className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input type="search" aria-label="Procurar por nome, telemóvel ou número" value={query} onChange={e => setQuery(e.target.value)} placeholder="Nome, telemóvel ou número" maxLength={80} className={cn(STD_INPUT_CLASS, 'h-12 pl-11 text-base')} />
                </div>
                <div className="grid grid-cols-2 gap-2 lg:flex">
                    <Button className="h-12 px-4" disabled={!canSell} onClick={() => setSelling('many')}><ShoppingBag size={16} /> Vender vários</Button>
                    <Button className="h-12 px-4" variant="outline" disabled={!raffle.soldCount} onClick={() => setBulk(true)}><ListChecks size={16} /> Tratar vários</Button>
                </div>
            </div>

            {text ? (
                <TicketResults raffle={raffle} text={text} typed={typed} onOpen={setOpen} onShow={showNumber} />
            ) : (
                <>
                    <div className="flex items-center gap-2">
                        <Button variant="outline" className={PAGER} aria-label="Números anteriores" disabled={index === 0} onClick={() => setIndex(index - 1)}><ChevronLeft size={20} /></Button>
                        <div className="flex-1">
                            <AdminSelect aria-label="Escolher os números a mostrar" value={index} onChange={e => setIndex(Number(e.target.value))}>
                                {pages.map((p, i) => <option key={p.from} value={i}>Números {p.from} a {p.to}</option>)}
                            </AdminSelect>
                        </div>
                        <Button variant="outline" className={PAGER} aria-label="Números seguintes" disabled={index >= pages.length - 1} onClick={() => setIndex(index + 1)}><ChevronRight size={20} /></Button>
                    </div>
                    {tickets === undefined
                        ? <div className="flex h-64 items-center justify-center text-slate-400"><Loader2 className="animate-spin" aria-label="A carregar" /></div>
                        : <NumberGrid from={block.from} to={block.to} sold={sold} selected={selected} free={raffle.ticketPrice === 0} canSell={canSell} onToggle={toggle} onOpen={setOpen} />}
                    <p className="text-xs text-slate-400">Toque num número livre para o escolher, ou num vendido para ver quem comprou.</p>
                </>
            )}

            {picked.length > 0 && canSell && (
                <div className="sticky bottom-4 z-20 flex items-center gap-3 rounded-2xl border border-brand-500/50 bg-slate-950/95 p-3 pl-4 shadow-2xl backdrop-blur-xl">
                    <p className="min-w-0 flex-1 text-sm text-white" role="status">
                        <span className="block truncate font-semibold tabular-nums">{formatNumbers(picked, 6)}</span>
                        <span className="text-xs text-slate-400">{plural(picked.length, 'número', 'números')}{raffle.ticketPrice > 0 && ` · ${formatMoney(amount(picked.length, raffle.ticketPrice))}`}</span>
                    </p>
                    <Button variant="ghost" size="icon" aria-label="Limpar a escolha" onClick={() => setSelected(NONE)}><X size={18} /></Button>
                    <Button className="h-12" onClick={() => setSelling('picked')}><ShoppingBag size={16} /> Vender</Button>
                </div>
            )}

            {selling && <SellModal raffle={raffle} numbers={selling === 'picked' ? picked : undefined} memory={memory} notify={notify} onClose={() => setSelling(null)} onSold={() => setSelected(NONE)} />}
            {bulk && <BulkModal raffle={raffle} notify={notify} onClose={() => setBulk(false)} />}
            {open && <TicketModal key={open.number} raffle={raffle} ticket={open} notify={notify} onClose={() => setOpen(null)} />}
        </div>
    );
};

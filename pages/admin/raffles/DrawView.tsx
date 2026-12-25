import React, { useState } from 'react';
import { useMutation } from 'convex/react';
import { Dices, Gift, MonitorPlay, Phone, RotateCcw, Trophy } from 'lucide-react';
import { Button } from '../../../components/ui/UIComponents';
import { api } from '../../../convex/_generated/api';
import { isEventUpcoming } from '../../../utils/eventTime';
import { formatEventDate } from '../../../utils/share';
import { entering, plural, rafflePath } from '../../../utils/raffleView';
import { cn } from '../../../utils/cn';
import { ConfirmAction } from '../tournaments/ConfirmAction';
import { useRun, type Notify } from '../tournaments/useRun';
import { RedrawModal } from './RedrawModal';
import type { AdminRaffle } from './types';

interface DrawViewProps {
    raffle: AdminRaffle;
    notify: Notify;
}

type Prize = AdminRaffle['prizes'][number];
type DrawnPrize = Prize & { winningNumber: number };
const isDrawn = (p: Prize): p is DrawnPrize => p.winningNumber !== undefined;

const Option: React.FC<{ checked: boolean; onChange: (v: boolean) => void; label: string; hint: string }> = ({ checked, onChange, label, hint }) => (
    <label className="flex min-h-12 cursor-pointer items-start gap-3 rounded-xl border border-white/10 bg-black/20 p-3 text-sm">
        <input type="checkbox" checked={checked} onChange={e => onChange(e.target.checked)} className="mt-0.5 h-5 w-5 shrink-0 accent-brand-500" />
        <span><span className="block font-medium text-white">{label}</span><span className="text-xs text-slate-400">{hint}</span></span>
    </label>
);

/** One prize: a button before the draw, the number and who to call after it. */
const PrizeRow: React.FC<{ raffle: AdminRaffle; prize: Prize; position: number; canDraw: boolean; onDraw: () => void; onRedraw: (p: DrawnPrize) => void }> = ({ raffle, prize, position, canDraw, onDraw, onRedraw }) => {
    const winner = raffle.winners.find(w => w.prizeId === prize.id);
    return (
        <li className={cn('rounded-2xl border p-4', isDrawn(prize) ? 'border-emerald-500/40 bg-emerald-500/10' : 'border-white/10 bg-white/[0.03]')}>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <div className="flex min-w-0 flex-1 items-center gap-3">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/5 text-slate-300">{isDrawn(prize) ? <Trophy size={20} aria-hidden="true" /> : <Gift size={20} aria-hidden="true" />}</span>
                    <div className="min-w-0">
                        <p className="text-xs text-slate-400">{position}.º prémio</p>
                        <p className="break-words font-semibold text-white">{prize.name}</p>
                    </div>
                </div>
                {!isDrawn(prize) && <Button disabled={!canDraw} onClick={onDraw} aria-label={`Sortear: ${prize.name}`}><Dices size={16} /> Sortear</Button>}
                {isDrawn(prize) && <p className="text-4xl font-bold tabular-nums text-white"><span className="sr-only">Saiu o número </span>{prize.winningNumber}</p>}
            </div>
            {isDrawn(prize) && (
                <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-white/10 pt-3 text-sm text-slate-200">
                    <span className="min-w-0 break-words font-medium">{winner?.buyerName ?? 'Sem dados do comprador'}</span>
                    {winner?.buyerPhone && <a href={`tel:${winner.buyerPhone.replace(/[^\d+]/g, '')}`} className="inline-flex h-11 items-center gap-2 rounded-xl border border-white/15 px-4 hover:bg-white/5 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand-500"><Phone size={16} /> {winner.buyerPhone}</a>}
                    {winner?.seller && <span className="text-slate-400">Vendedor: {winner.seller}</span>}
                    {raffle.ticketPrice > 0 && winner && !winner.paid && <span className="font-semibold text-amber-200">Por pagar</span>}
                    <span className="text-xs text-slate-400">{prize.poolSize ? `Entraram ${plural(prize.poolSize, 'número', 'números')}` : ''}</span>
                    <Button size="sm" variant="ghost" className="ml-auto h-11" onClick={() => onRedraw(prize)}><RotateCcw size={14} /> Voltar a sortear</Button>
                </div>
            )}
            {prize.redraws?.map(r => <p key={r.at} className="mt-2 text-xs text-slate-400">Antes saiu o {r.number} ({new Date(r.at).toLocaleString('pt-PT', { dateStyle: 'short', timeStyle: 'short' })}). Motivo: {r.reason}</p>)}
        </li>
    );
};

/** The moment itself: who is in, one button per prize, and the winners to call. */
export const DrawView: React.FC<DrawViewProps> = ({ raffle, notify }) => {
    const draw = useMutation(api.raffleDraws.draw);
    const { busy, run } = useRun(notify);
    const [includeUnpaid, setIncludeUnpaid] = useState(false);
    const [allowRepeat, setAllowRepeat] = useState(false);
    const [asking, setAsking] = useState<Prize | 'all' | null>(null);
    const [redrawing, setRedrawing] = useState<DrawnPrize | null>(null);
    const missing = raffle.prizes.filter(p => !isDrawn(p));
    const options = { includeUnpaid, allowRepeat };
    const pool = entering(raffle, options);
    const unpaid = raffle.ticketPrice > 0 ? raffle.soldCount - raffle.paidCount : 0;
    const canDraw = raffle.status === 'open' && pool > 0 && !busy;
    const first = missing.length === raffle.prizes.length;

    const confirm = async () => {
        if (!asking) return;
        const prizeId = asking === 'all' ? undefined : asking.id;
        const result = await run(() => draw({ raffleId: raffle._id, prizeId, ...options }), r => (r.winners.length === 1 ? `Saiu o número ${r.winners[0].number}.` : `${r.winners.length} prémios sorteados.`));
        if (result.ok) setAsking(null);
    };

    return (
        <div className="space-y-5">
            {raffle.status === 'draft' && <p className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-100">Abra primeiro as vendas. Só entram no sorteio os números vendidos.</p>}
            {raffle.status === 'cancelled' && <p className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-100">Este sorteio foi anulado. Carregue em <b>Reabrir</b> para o retomar.</p>}
            {raffle.status === 'open' && (
                <div className="flex flex-col gap-3 rounded-2xl border border-white/10 bg-white/[0.03] p-4 sm:flex-row sm:items-center">
                    <MonitorPlay size={24} aria-hidden="true" className="hidden shrink-0 text-brand-300 sm:block" />
                    <p className="flex-1 text-sm text-slate-200">Tem televisor ou projetor? Abra lá o ecrã do sorteio. Depois sorteie daqui, no telemóvel: o número aparece sozinho.</p>
                    <Button variant="outline" onClick={() => window.open(`${rafflePath(raffle.slug)}?ecra=1`, '_blank', 'noopener')}>Abrir o ecrã</Button>
                </div>
            )}
            {missing.length > 0 && raffle.status === 'open' && (
                <section className="space-y-3 rounded-2xl border border-brand-500/30 bg-brand-500/10 p-4">
                    <p className="text-sm text-slate-100" role="status"><b className="text-2xl tabular-nums text-white">{pool}</b> {pool === 1 ? 'número entra' : 'números entram'} no próximo prémio.{unpaid > 0 && !includeUnpaid && ` ${plural(unpaid, 'número por pagar fica', 'números por pagar ficam')} de fora.`}</p>
                    <div className="grid gap-2 sm:grid-cols-2">
                        {unpaid > 0 && <Option checked={includeUnpaid} onChange={setIncludeUnpaid} label="Incluir os que estão por pagar" hint="Por omissão só entra quem já pagou." />}
                        <Option checked={allowRepeat} onChange={setAllowRepeat} label="O mesmo número pode ganhar vários prémios" hint="Por omissão cada número ganha no máximo um." />
                    </div>
                    {missing.length > 1 && <Button variant="outline" disabled={!canDraw} onClick={() => setAsking('all')}><Dices size={16} /> Sortear {first ? 'todos os prémios' : `os ${missing.length} que faltam`}</Button>}
                </section>
            )}
            <ol className="space-y-3">
                {raffle.prizes.map((p, i) => <PrizeRow key={p.id} raffle={raffle} prize={p} position={i + 1} canDraw={canDraw} onDraw={() => setAsking(p)} onRedraw={setRedrawing} />)}
            </ol>
            <p className="text-xs text-slate-400">O número é escolhido ao acaso no servidor, com a mesma hipótese para todos. Cada sorteio fica registado com a data, o prémio, o número e quantos entraram.</p>

            {asking && (
                <ConfirmAction icon={<Dices size={20} />} eyebrow={asking === 'all' ? plural(missing.length, 'prémio', 'prémios') : 'Sortear'} title={asking === 'all' ? 'Sortear todos de uma vez?' : `Sortear «${asking.name}»?`} description={`${plural(pool, 'número entra', 'números entram')} no sorteio${includeUnpaid && unpaid > 0 ? ', incluindo os que estão por pagar' : ''}. O resultado aparece logo na página pública e no ecrã.`} confirmLabel="Sortear agora" busy={busy} onCancel={() => setAsking(null)} onConfirm={() => void confirm()}>
                    <ul className="list-disc space-y-1 pl-5 text-sm text-slate-300">
                        {first && <li><b>As vendas fecham</b> com o primeiro prémio e já não reabrem.</li>}
                        {first && unpaid > 0 && !includeUnpaid && <li>{plural(unpaid, 'número por pagar não entra', 'números por pagar não entram')}.</li>}
                        {raffle.drawDate && isEventUpcoming(raffle.drawDate) && <li>O sorteio está marcado para {formatEventDate(raffle.drawDate)}.</li>}
                        <li>O resultado não se apaga.</li>
                    </ul>
                </ConfirmAction>
            )}
            {redrawing && <RedrawModal raffle={raffle} prize={redrawing} options={options} notify={notify} onClose={() => setRedrawing(null)} />}
        </div>
    );
};

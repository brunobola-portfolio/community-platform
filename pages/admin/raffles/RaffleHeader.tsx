import React, { useState } from 'react';
import { useMutation } from 'convex/react';
import { ArrowRight, Ban, CheckCircle2, ExternalLink, MessageCircle, MonitorPlay, Pencil, Printer, RotateCcw, ShoppingBag } from 'lucide-react';
import { Button } from '../../../components/ui/UIComponents';
import { api } from '../../../convex/_generated/api';
import { todayIso } from '../../../convex/lib/aiChat/dates';
import { absoluteUrl, formatEventDate, whatsappShareUrl } from '../../../utils/share';
import { percentSold, phaseLabel, plural, priceLabel, rafflePath, raffleShareText } from '../../../utils/raffleView';
import { progressWidthClass } from '../../../utils/text';
import { cn } from '../../../utils/cn';
import { ConfirmAction } from '../tournaments/ConfirmAction';
import { useRun, type Notify } from '../tournaments/useRun';
import { PermitNotice } from './PermitNotice';
import { PrintModal } from './PrintModal';
import { TOUCH, type AdminRaffle } from './types';
import type { RaffleTabId } from './RaffleWorkspace';

interface RaffleHeaderProps {
    raffle: AdminRaffle;
    view: RaffleTabId;
    onGo: (view: RaffleTabId) => void;
    onEdit: () => void;
    notify: Notify;
}

const STEPS = ['Preparar', 'Vender', 'Sortear'];

interface NextStep { step: number; text: string; go?: { label: string; view: RaffleTabId } }

/** The one thing to do now, in words. */
function nextStep(raffle: AdminRaffle): NextStep {
    const drawn = raffle.prizes.filter(p => p.winningNumber !== undefined).length;
    const unpaid = raffle.ticketPrice > 0 ? raffle.soldCount - raffle.paidCount : 0;
    if (raffle.status === 'cancelled') return { step: 0, text: raffle.paidCount && raffle.ticketPrice ? `Sorteio anulado. Há ${plural(raffle.paidCount, 'número pago', 'números pagos')} para devolver: veja quem em Números.` : 'Sorteio anulado. A página pública está escondida.' };
    if (raffle.status === 'draft') return { step: 0, text: 'Confirme os prémios, os números e o preço. Depois abra as vendas: a página pública aparece nesse momento.' };
    if (raffle.status === 'drawn') return { step: 3, text: 'Todos os prémios têm número. Avise os vencedores e partilhe os resultados.', go: { label: 'Ver vencedores', view: 'draw' } };
    if (drawn) return { step: 2, text: `${drawn} de ${plural(raffle.prizes.length, 'prémio sorteado', 'prémios sorteados')}. As vendas estão fechadas.`, go: { label: 'Continuar o sorteio', view: 'draw' } };
    if (!raffle.soldCount) return { step: 1, text: 'Toque num número para o vender, ou imprima cadernos para os vendedores.', go: { label: 'Vender números', view: 'numbers' } };
    if (raffle.soldCount === raffle.ticketCount) return { step: 2, text: `Está tudo vendido!${unpaid ? ` Falta receber ${plural(unpaid, 'número', 'números')} antes de sortear.` : ' Pode sortear.'}`, go: unpaid ? { label: 'Ver quem falta', view: 'unpaid' } : { label: 'Ir para o sorteio', view: 'draw' } };
    if (raffle.drawDate && raffle.drawDate.slice(0, 10) <= todayIso(Date.now())) {
        return { step: 2, text: `Chegou o dia do sorteio. Vendidos ${raffle.soldCount} de ${raffle.ticketCount}.${unpaid ? ` Falta receber ${plural(unpaid, 'número', 'números')}: veja em Por pagar.` : ''}`, go: { label: 'Ir para o sorteio', view: 'draw' } };
    }
    return { step: 1, text: `Vendidos ${raffle.soldCount} de ${raffle.ticketCount}.${unpaid ? ` ${plural(unpaid, 'número está', 'números estão')} por pagar.` : ''} No dia, abra Sorteio e o ecrã da sala.`, go: { label: 'Vender números', view: 'numbers' } };
}

export const RaffleHeader: React.FC<RaffleHeaderProps> = ({ raffle, view, onGo, onEdit, notify }) => {
    const setStatus = useMutation(api.raffles.setStatus);
    const { busy, run } = useRun(notify);
    const [asking, setAsking] = useState<'open' | 'cancelled' | null>(null);
    const [printing, setPrinting] = useState(false);
    const next = nextStep(raffle);
    const path = rafflePath(raffle.slug);
    const isPublic = raffle.status === 'open' || raffle.status === 'drawn';
    const drawn = raffle.prizes.filter(p => p.winningNumber !== undefined).length;
    const when = raffle.drawDate ? formatEventDate(raffle.drawDate) : '';
    const percent = percentSold(raffle.soldCount, raffle.ticketCount);
    const go = (url: string) => window.open(url, '_blank', 'noopener');

    const change = async (status: 'open' | 'cancelled' | 'draft', done: string) => {
        const result = await run(() => setStatus({ id: raffle._id, status }), done);
        if (result.ok) setAsking(null);
    };

    return (
        <section className="overflow-hidden rounded-3xl border border-white/10 bg-linear-to-br from-brand-950/50 via-slate-950/40 to-transparent">
            <div className="flex flex-col gap-4 p-5 md:flex-row md:items-start md:justify-between md:p-6">
                <div className="min-w-0">
                    <p className="text-xs font-bold uppercase tracking-widest text-brand-400">{phaseLabel(raffle.status, drawn)}{raffle.clubName ? ` · ${raffle.clubName}` : ''}</p>
                    <h2 className="mt-1 break-words text-2xl font-semibold text-white">{raffle.title}</h2>
                    <p className="mt-1 text-sm text-slate-400">{when || 'Dia do sorteio por marcar'} · {priceLabel(raffle.ticketPrice)}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                    <Button size="sm" variant="outline" className={TOUCH} onClick={onEdit}><Pencil size={14} /> Editar</Button>
                    <Button size="sm" variant="outline" className={TOUCH} onClick={() => setPrinting(true)}><Printer size={14} /> Imprimir</Button>
                    {isPublic && (
                        <>
                            <Button size="sm" variant="outline" className={TOUCH} onClick={() => go(path)}><ExternalLink size={14} /> Página pública</Button>
                            <Button size="sm" variant="outline" className={TOUCH} onClick={() => go(`${path}?ecra=1`)} title="Para o projetor ou televisor da sala"><MonitorPlay size={14} /> Ecrã do sorteio</Button>
                            <Button size="sm" variant="outline" className={TOUCH} onClick={() => go(whatsappShareUrl(raffleShareText(raffle, when), absoluteUrl(path)))}><MessageCircle size={14} /> WhatsApp</Button>
                        </>
                    )}
                </div>
            </div>

            <ol className="grid grid-cols-3 border-y border-white/10 bg-black/20" aria-label="Etapas do sorteio">
                {STEPS.map((label, i) => {
                    const done = i < next.step;
                    const current = i === next.step && raffle.status !== 'cancelled';
                    return (
                        <li key={label} aria-current={current ? 'step' : undefined} className={cn('flex items-center justify-center gap-2 px-2 py-3 text-xs font-medium sm:text-sm', current ? 'text-white' : done ? 'text-emerald-400' : 'text-slate-500')}>
                            {done ? <CheckCircle2 size={16} aria-hidden="true" /> : <span className={cn('flex h-5 w-5 items-center justify-center rounded-full border text-[11px]', current ? 'border-brand-400 bg-brand-500 text-white' : 'border-slate-600')}>{i + 1}</span>}
                            {label}
                        </li>
                    );
                })}
            </ol>

            <div className="flex flex-col gap-4 p-5 md:flex-row md:items-center md:p-6">
                <div className="flex-1">
                    <p className="text-sm text-slate-200">{next.text}</p>
                    {raffle.status !== 'draft' && (
                        <div className="mt-3 flex items-center gap-3">
                            <div className="h-2 flex-1 overflow-hidden rounded-full bg-white/10" role="progressbar" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} aria-label="Números vendidos">
                                <div className={cn('h-full rounded-full bg-linear-to-r from-brand-500 to-emerald-400', progressWidthClass(percent))} />
                            </div>
                            <span className="text-xs tabular-nums text-slate-400">{percent}%</span>
                        </div>
                    )}
                </div>
                <div className="flex flex-wrap gap-2">
                    {next.go && next.go.view !== view && <Button size="sm" className={TOUCH} onClick={() => onGo(next.go!.view)}>{next.go.label} <ArrowRight size={14} /></Button>}
                    {raffle.status === 'draft' && <Button size="sm" className={TOUCH} onClick={() => setAsking('open')}><ShoppingBag size={14} /> Abrir vendas</Button>}
                    {raffle.status === 'cancelled' && <Button size="sm" variant="outline" className={TOUCH} disabled={busy} onClick={() => void change('open', 'Vendas reabertas.')}><RotateCcw size={14} /> Reabrir</Button>}
                    {raffle.status === 'open' && !drawn && raffle.soldCount === 0 && <Button size="sm" variant="ghost" className={TOUCH} disabled={busy} onClick={() => void change('draft', 'Voltou a rascunho. A página pública ficou escondida.')}><RotateCcw size={14} /> Voltar a rascunho</Button>}
                    {raffle.status === 'open' && !drawn && raffle.soldCount > 0 && <Button size="sm" variant="ghost" className={TOUCH} onClick={() => setAsking('cancelled')}><Ban size={14} /> Anular sorteio</Button>}
                </div>
            </div>

            {printing && <PrintModal raffle={raffle} notify={notify} onClose={() => setPrinting(false)} />}
            {asking === 'open' && (
                <ConfirmAction icon={<ShoppingBag size={20} />} eyebrow="Vendas" title="Abrir as vendas?" description="A página do sorteio fica visível no site e já se podem vender números." confirmLabel="Abrir vendas" busy={busy} onCancel={() => setAsking(null)} onConfirm={() => void change('open', 'Vendas abertas. Já pode vender números e partilhar a página.')}>
                    <div className="space-y-4 text-sm text-slate-300">
                        <p>{plural(raffle.ticketCount, 'número', 'números')}, {priceLabel(raffle.ticketPrice).toLowerCase()}, {plural(raffle.prizes.length, 'prémio', 'prémios')}.</p>
                        {raffle.ticketPrice > 0 && !raffle.permitReference && <PermitNotice />}
                    </div>
                </ConfirmAction>
            )}
            {asking === 'cancelled' && (
                <ConfirmAction icon={<Ban size={20} />} eyebrow="Anular" title="Anular o sorteio?" description="As vendas param e a página pública fica escondida. As vendas feitas não se apagam, para poder devolver o dinheiro." confirmLabel="Anular sorteio" tone="danger" busy={busy} onCancel={() => setAsking(null)} onConfirm={() => void change('cancelled', 'Sorteio anulado.')}>
                    <p className="text-sm text-slate-400"><b className="text-slate-200">Reabrir</b> volta atrás a qualquer momento.</p>
                </ConfirmAction>
            )}
        </section>
    );
};

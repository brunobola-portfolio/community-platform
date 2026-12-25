import React from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useQuery } from 'convex/react';
import { CalendarDays, Gift, MonitorPlay, Ticket } from 'lucide-react';
import { api } from '../convex/_generated/api';
import { useData } from '../context/DataContext';
import { PageMeta } from '../components/PageMeta';
import { Button } from '../components/ui/UIComponents';
import { ShareBar } from '../components/ui/ShareBar';
import { MyNumber } from '../components/raffles/MyNumber';
import { PrizeList } from '../components/raffles/PrizeList';
import { RaffleScreen } from '../components/raffles/RaffleScreen';
import { absoluteUrl, eventPath, formatEventDate } from '../utils/share';
import { percentSold, phaseLabel, plural, priceLabel, rafflePath, raffleShareText } from '../utils/raffleView';
import { progressWidthClass } from '../utils/text';
import { cn } from '../utils/cn';

const NotFound: React.FC = () => (
    <div className="mx-auto max-w-xl px-4 py-32 text-center">
        <PageMeta title="Sorteio não encontrado" />
        <Gift size={40} aria-hidden="true" className="mx-auto text-brand-600 dark:text-brand-400" />
        <h1 className="mt-4 text-2xl font-semibold text-slate-900 dark:text-white">Sorteio não encontrado</h1>
        <p className="mt-2 text-slate-600 dark:text-slate-400">Pode ainda não estar aberto ou ter sido anulado.</p>
        <Link to="/events" className="mt-6 inline-block text-brand-700 underline dark:text-brand-400">Ver a agenda</Link>
    </div>
);

/** How far the sale is: a bar and the words, never the names. */
const SalesBar: React.FC<{ sold: number; total: number }> = ({ sold, total }) => {
    const percent = percentSold(sold, total);
    return (
        <div>
            <div className="flex items-baseline justify-between gap-3 text-sm">
                <span className="font-semibold text-slate-900 dark:text-white">{percent}% vendido</span>
                <span className="tabular-nums text-slate-600 dark:text-slate-400">{sold} de {total} números</span>
            </div>
            <div role="progressbar" aria-label="Números vendidos" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} className="mt-2 h-3 overflow-hidden rounded-full bg-slate-200 dark:bg-white/10">
                <div className={cn('h-full rounded-full bg-linear-to-r from-brand-600 to-accent-500', progressWidthClass(percent))} />
            </div>
        </div>
    );
};

/**
 * The page behind the QR code on the tickets: prizes, date, results and "did
 * mine win?". `?ecra=1` turns it into the screen for the projector.
 */
export const RafflePage: React.FC = () => {
    const { slug = '' } = useParams<{ slug: string }>();
    const [params, setParams] = useSearchParams();
    const { settings } = useData();
    const raffle = useQuery(api.raffles.publicBySlug, { slug });

    if (raffle === undefined) {
        return <div className="mx-auto max-w-5xl px-4 py-32"><div className="h-40 animate-pulse rounded-3xl bg-slate-200 dark:bg-white/5" /></div>;
    }
    if (raffle === null) return <NotFound />;

    const url = absoluteUrl(rafflePath(raffle.slug));
    const when = raffle.drawDate ? formatEventDate(raffle.drawDate) : '';
    const drawn = raffle.prizes.filter(p => p.winningNumber !== undefined).length;
    const meta = <PageMeta title={raffle.title} description={`${plural(raffle.prizes.length, 'prémio', 'prémios')} a sorteio. ${priceLabel(raffle.ticketPrice)}.`} path={rafflePath(raffle.slug)} image={raffle.imageUrl ?? undefined} />;

    if (params.get('ecra') === '1') {
        return <>{meta}<RaffleScreen title={raffle.title} when={when} url={url} raffle={raffle} onExit={() => { params.delete('ecra'); setParams(params, { replace: true }); }} /></>;
    }

    return (
        <div className="mx-auto max-w-5xl px-4 pb-24 pt-28 md:pt-32">
            {meta}
            <header className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
                <div className="min-w-0">
                    <span className={cn('inline-flex rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wider', drawn ? 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-300' : 'bg-brand-500/15 text-brand-700 dark:text-brand-300')}>{phaseLabel(raffle.status, drawn)}</span>
                    <h1 className="mt-3 break-words font-serif text-3xl font-bold text-slate-900 md:text-5xl dark:text-white">{raffle.title}</h1>
                    <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-base text-slate-600 dark:text-slate-400">
                        {when && <span className="inline-flex items-center gap-1.5"><CalendarDays size={16} aria-hidden="true" /> {when}</span>}
                        <span className="inline-flex items-center gap-1.5"><Ticket size={16} aria-hidden="true" /> {priceLabel(raffle.ticketPrice)}</span>
                        {raffle.clubName && <span>{raffle.clubName}</span>}
                    </p>
                    {raffle.event && <Link to={eventPath(raffle.event.slug)} className="mt-2 inline-block text-sm text-brand-700 underline dark:text-brand-400">Sorteado em: {raffle.event.title}</Link>}
                </div>
                <Button variant="outline" className="shrink-0 self-start md:self-auto" onClick={() => { params.set('ecra', '1'); setParams(params); }}><MonitorPlay size={16} /> Modo ecrã</Button>
            </header>

            <div className="mt-8 grid gap-8 lg:grid-cols-[3fr_2fr]">
                <div className="space-y-6">
                    {raffle.imageUrl && <img src={raffle.imageUrl} alt={`Cartaz: ${raffle.title}`} className="max-h-[32rem] w-full rounded-3xl bg-slate-100 object-contain dark:bg-white/5" />}
                    {raffle.description && <p className="whitespace-pre-line text-base leading-relaxed text-slate-700 dark:text-slate-300">{raffle.description}</p>}
                    <section>
                        <h2 className="mb-3 font-serif text-2xl font-bold text-slate-900 dark:text-white">{drawn ? 'Números premiados' : 'Prémios'}</h2>
                        <PrizeList prizes={raffle.prizes} />
                        <p className="mt-3 text-sm text-slate-600 dark:text-slate-400">Esta página atualiza sozinha durante o sorteio. Por respeito a quem compra, mostra só números, nunca nomes.</p>
                    </section>
                </div>
                <aside className="space-y-6">
                    <MyNumber raffle={raffle} />
                    <section className="space-y-4 rounded-3xl border border-slate-200 bg-white p-5 dark:border-white/10 dark:bg-white/[0.03]">
                        <SalesBar sold={raffle.soldCount} total={raffle.ticketCount} />
                        {drawn === 0 && raffle.soldCount < raffle.ticketCount && <p className="text-sm text-slate-600 dark:text-slate-400">Para comprar números, fale com a organização{settings.contactEmail ? <>: <a href={`mailto:${settings.contactEmail}`} className="break-all text-brand-700 underline dark:text-brand-400">{settings.contactEmail}</a></> : ''}.</p>}
                        {raffle.permitReference && <p className="text-xs text-slate-600 dark:text-slate-400">Autorização: {raffle.permitReference}</p>}
                    </section>
                    <ShareBar url={url} title={raffle.title} text={raffleShareText(raffle, when)} />
                </aside>
            </div>
        </div>
    );
};

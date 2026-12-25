import React, { useEffect, useRef, useState } from 'react';
import { CalendarDays, Expand, Gift, X } from 'lucide-react';
import { LiveQr } from '../tournament/LiveQr';
import { NumberReel } from './NumberReel';
import { PrizeList } from './PrizeList';
import { useReveal } from './useReveal';
import { shortUrl } from '../../utils/qr';
import { plural, type PublicPrize } from '../../utils/raffleView';

interface RaffleScreenProps {
    title: string;
    when: string;
    /** Absolute link to the public page, for the QR code. */
    url: string;
    raffle: { firstNumber: number; ticketCount: number; soldCount: number; status: 'open' | 'drawn'; prizes: PublicPrize[] };
    onExit: () => void;
}

const ICON_BUTTON = 'rounded-xl border border-white/15 p-3 hover:bg-white/10 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand-500';

/** Before the first prize: what is at stake, and the code to follow it on a phone. */
const Welcome: React.FC<{ when: string; url: string; soldCount: number }> = ({ when, url, soldCount }) => (
    <div className="flex h-full flex-col items-center justify-center gap-8 text-center">
        <Gift size={72} aria-hidden="true" className="text-brand-300" />
        <p className="font-serif text-4xl font-bold xl:text-6xl">O sorteio vai começar</p>
        {when && <p className="flex items-center gap-3 text-2xl text-slate-200 xl:text-3xl"><CalendarDays size={30} aria-hidden="true" className="text-brand-300" /> {when}</p>}
        <p className="text-xl text-slate-400 xl:text-2xl">{plural(soldCount, 'número vendido', 'números vendidos')}</p>
        <figure className="flex items-center gap-5 text-left">
            <LiveQr url={url} label="Código QR da página do sorteio" className="h-40 w-40 p-2" />
            <figcaption>
                <span className="block text-2xl font-semibold">Veja no telemóvel se ganhou</span>
                <span className="block text-lg text-slate-400">Aponte a câmara ao código</span>
            </figcaption>
        </figure>
    </div>
);

/**
 * For the projector: the prize, the reel and the number, one at a time, as the
 * board draws them on a phone. The number always comes from the server; the
 * animation only gives the room time to hold its breath.
 */
export const RaffleScreen: React.FC<RaffleScreenProps> = ({ title, when, url, raffle, onExit }) => {
    const { current, rolling, hidden } = useReveal(raffle.prizes);
    const [clock, setClock] = useState(() => new Date());
    const finished = raffle.status === 'drawn' && hidden.size === 0;

    // Held in a ref: the parent re-renders with every sale and must not restart the clock
    const exit = useRef(onExit);
    useEffect(() => { exit.current = onExit; }, [onExit]);
    useEffect(() => {
        const tick = window.setInterval(() => setClock(new Date()), 1000);
        const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && !document.fullscreenElement) exit.current(); };
        window.addEventListener('keydown', onKey);
        return () => { window.clearInterval(tick); window.removeEventListener('keydown', onKey); };
    }, []);

    const fullscreen = () => { void document.documentElement.requestFullscreen?.().catch(() => undefined); };
    const position = current ? raffle.prizes.findIndex((p) => p.id === current.id) + 1 : 0;

    return (
        <div className="dark fixed inset-0 z-[100] flex flex-col overflow-y-auto bg-dark-bg text-white lg:overflow-hidden">
            <header className="flex items-center gap-4 border-b border-white/10 px-5 py-4 lg:gap-6 lg:px-8">
                <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold uppercase tracking-[0.3em] text-brand-300">{finished ? 'Resultados' : 'Sorteio de prémios'}</p>
                    <h1 className="truncate font-serif text-2xl font-bold lg:text-5xl">{title}</h1>
                </div>
                {current && (
                    <div className="hidden items-center gap-3 lg:flex">
                        <LiveQr url={url} label="Código QR da página do sorteio" className="h-28 w-28 p-2" />
                        <p className="max-w-44 text-base leading-snug"><span className="block font-semibold">Veja se ganhou</span><span className="break-words text-slate-400">{shortUrl(url)}</span></p>
                    </div>
                )}
                <div className="hidden text-4xl font-bold tabular-nums sm:block">{clock.toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' })}</div>
                <div className="flex gap-2">
                    <button type="button" onClick={fullscreen} aria-label="Ecrã inteiro" title="Ecrã inteiro" className={ICON_BUTTON}><Expand size={20} /></button>
                    <button type="button" onClick={onExit} aria-label="Sair do modo ecrã" title="Sair do modo ecrã" className={ICON_BUTTON}><X size={20} /></button>
                </div>
            </header>
            <main className="grid flex-1 gap-8 px-5 py-6 lg:min-h-0 lg:grid-cols-[3fr_2fr] lg:px-8">
                <div className="flex min-h-[50vh] flex-col justify-center rounded-3xl border border-white/10 bg-linear-to-br from-brand-950 via-slate-950 to-dark-bg p-6 lg:min-h-0">
                    {current ? (
                        <div className="text-center">
                            <p className="text-xl font-semibold uppercase tracking-[0.25em] text-brand-300 xl:text-2xl">{position}.º prémio</p>
                            {/* Sized by the screen in both directions: a 720p projector must show it all without scrolling */}
                            <p className="mt-2 break-words font-serif text-4xl font-bold leading-tight lg:line-clamp-2 lg:text-[min(8vh,4vw)]">{current.name}</p>
                            <NumberReel key={`${current.id}:${current.winningNumber}`} result={current.winningNumber ?? 0} firstNumber={raffle.firstNumber} ticketCount={raffle.ticketCount} rolling={rolling} className="my-6 text-[min(9rem,22vw)] lg:text-[min(32vh,15vw)]" />
                            <p className="text-xl text-slate-400 xl:text-2xl">
                                {rolling ? 'A sortear…' : current.poolSize ? `Entraram ${plural(current.poolSize, 'número', 'números')} neste prémio` : ' '}
                            </p>
                        </div>
                    ) : <Welcome when={when} url={url} soldCount={raffle.soldCount} />}
                    <p role="status" className="sr-only">{current && !rolling ? `${current.name}: saiu o número ${current.winningNumber}.` : ''}</p>
                </div>
                <div className="custom-scrollbar -m-1 p-1 lg:min-h-0 lg:overflow-y-auto">
                    <PrizeList prizes={raffle.prizes} hidden={hidden} activeId={current?.id} large />
                </div>
            </main>
        </div>
    );
};

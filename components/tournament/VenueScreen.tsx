import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Expand, Megaphone, Pause, Play, X } from 'lucide-react';
import { inPlay } from '../../convex/lib/tournament/courts';
import { cn } from '../../utils/cn';
import { courtNoun, plural } from '../../utils/tournamentText';
import { LiveQr } from './LiveQr';
import { HowToPlaySlide } from './HowToPlay';
import { PhoneSlide, WelcomeSlide } from './VenueWelcome';
import { venueSlides, type Slide } from './venueSlides';
import { phaseFor, progress, publicPhase, teamIndex, type PublicPhase, type ViewMatch, type ViewTeam, type ViewTournament } from '../../utils/tournamentView';

interface VenueScreenProps {
    title: string;
    /** "Domingo, 29 de novembro às 15:00", shown while waiting for the draw. */
    when: string;
    location?: string;
    /** Absolute link to the live page, turned into the QR code in the corner. */
    url: string;
    tournament: ViewTournament;
    teams: ViewTeam[];
    matches: ViewMatch[];
    onExit: () => void;
}

const PHASE_LABEL: Record<PublicPhase, string> = { setup: 'Em breve', drawn: 'Sorteio feito', live: 'Ao vivo', finished: 'Resultado final' };

/** Seconds each slide stays up: long enough to find your team from the back of the room. */
const SLIDE_SECONDS = 20;

/** A call stays on every slide this long, so nobody misses it while the table is up. */
const FRESH_CALL_MS = 3 * 60_000;

/** Calls named in the band; with more, the rest are counted and listed on the slide of the calls. */
const NAMED_CALLS = 3;

const HEADER_BUTTON = 'rounded-xl border border-white/15 p-3 hover:bg-white/10 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand-500';

/** The latest calls, in a band across the screen: "Pista 3 · Os Ases × Bola Preta". */
const FreshCalls: React.FC<{ calls: ViewMatch[]; court: string; byId: Map<string, ViewTeam> }> = ({ calls, court, byId }) => (
    <div role="status" className="flex flex-wrap items-center gap-x-10 gap-y-1 bg-brand-600 px-4 py-2 lg:gap-y-2 lg:px-8 lg:py-3 text-white">
        <Megaphone size={32} aria-hidden="true" className="hidden shrink-0 lg:block" />
        {calls.slice(0, NAMED_CALLS).map(m => (
            <p key={m._id} className="text-base lg:text-3xl"><b className="mr-3">{court} {m.table}:</b>{byId.get(m.teamA ?? '')?.name} × {byId.get(m.teamB ?? '')?.name}</p>
        ))}
        {calls.length > NAMED_CALLS && <p className="text-base lg:text-3xl">e mais {plural(calls.length - NAMED_CALLS, 'jogo', 'jogos')}</p>}
    </div>
);

/**
 * For the TV or projector in the room: big type, no menus, and it cycles on
 * its own between the calls, the table(s), the round being played and the
 * brackets. A fresh call also crosses every slide for three minutes. The QR
 * code in the corner puts the same page on everyone's phone. It can be held on
 * one slide: the podium, while the photograph is taken.
 * Dark on purpose, like a scoreboard, whatever theme the laptop is in.
 */
export const VenueScreen: React.FC<VenueScreenProps> = ({ title, when, location, url, tournament, teams, matches, onExit }) => {
    const byId = useMemo(() => teamIndex(teams), [teams]);
    const [index, setIndex] = useState(0);
    const [paused, setPaused] = useState(false);
    const [clock, setClock] = useState(() => new Date());
    const { played, total } = progress(matches, phaseFor(tournament, teams, matches).undrawn);
    const phase = publicPhase(tournament.status, played);

    // The podium is the first slide: closing the tournament must show it at once,
    // not after the rotation comes round
    const [shownPhase, setShownPhase] = useState(phase);
    if (shownPhase !== phase) {
        setShownPhase(phase);
        setIndex(0);
    }

    const howTo: Slide = { key: 'how-to', title: 'Como se joga', body: <HowToPlaySlide tournament={tournament} /> };
    const slides: Slide[] = phase === 'setup' || !matches.length
        ? [{ key: 'welcome', title: 'Bem-vindos', body: <WelcomeSlide when={when} location={location} url={url} /> }, howTo]
        : [...(phase === 'drawn' ? [howTo] : []), ...venueSlides({ tournament, teams, matches, byId }), { key: 'phone', title: 'Siga no telemóvel', body: <PhoneSlide url={url} /> }];
    const slide = slides[index % slides.length];
    const fresh = tournament.status === 'running' && slide.key !== 'calls'
        ? inPlay(matches).filter(m => clock.getTime() - (m.startedAt ?? 0) < FRESH_CALL_MS).sort((a, b) => (b.startedAt ?? 0) - (a.startedAt ?? 0))
        : [];
    const bigCode = slide.key === 'welcome' || slide.key === 'phone';

    // Held in a ref: the parent re-renders on every result, and a new onExit must not restart
    // the 20-second rotation, or a busy afternoon would keep the TV on its first slide
    const exit = useRef(onExit);
    useEffect(() => { exit.current = onExit; }, [onExit]);

    useEffect(() => {
        const tick = window.setInterval(() => setClock(new Date()), 1000);
        const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && !document.fullscreenElement) exit.current(); if (e.key === 'ArrowRight') setIndex(i => i + 1); };
        window.addEventListener('keydown', onKey);
        return () => { window.clearInterval(tick); window.removeEventListener('keydown', onKey); };
    }, []);

    useEffect(() => {
        if (paused) return;
        const rotate = window.setInterval(() => setIndex(i => i + 1), SLIDE_SECONDS * 1000);
        return () => window.clearInterval(rotate);
    }, [paused]);

    const fullscreen = () => { void document.documentElement.requestFullscreen?.().catch(() => undefined); };

    return (
        <div className="dark fixed inset-0 z-[100] flex flex-col overflow-hidden bg-dark-bg text-white">
            <header className="flex flex-wrap items-center gap-x-6 gap-y-3 border-b border-white/10 px-4 py-3 lg:flex-nowrap lg:px-8 lg:py-4">
                <div className="min-w-0 flex-1 basis-full lg:basis-0">
                    <p className="text-xs font-bold uppercase tracking-widest text-brand-300 lg:text-sm lg:tracking-[0.3em]">{PHASE_LABEL[phase]}{total > 0 && ` · ${played}/${total} jogos`}</p>
                    <h1 className="break-words font-serif text-2xl font-bold sm:text-3xl lg:truncate lg:pb-1 lg:text-5xl lg:leading-tight">{title}</h1>
                </div>
                {!bigCode && (
                    <div className="hidden items-center gap-3 lg:flex">
                        <LiveQr url={url} className="h-32 w-32 p-2" />
                        <div className="max-w-36 text-base leading-snug">
                            <p className="font-semibold text-white">Siga no telemóvel</p>
                            <p className="text-slate-400">Aponte a câmara ao código</p>
                        </div>
                    </div>
                )}
                <div className="mr-auto lg:mr-0 lg:text-right">
                    <div className="text-2xl lg:text-4xl font-bold tabular-nums">{clock.toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' })}</div>
                    <div className="text-sm text-slate-400">{slide.title}</div>
                </div>
                <div className="flex gap-2">
                    <button type="button" onClick={() => setPaused(p => !p)} aria-pressed={paused} aria-label="Parar neste ecrã" title={paused ? 'Continuar a rodar' : 'Parar neste ecrã'} className={cn(HEADER_BUTTON, paused && 'border-brand-400 bg-brand-600')}>{paused ? <Play size={20} /> : <Pause size={20} />}</button>
                    <button type="button" onClick={fullscreen} aria-label="Ecrã inteiro" title="Ecrã inteiro" className={HEADER_BUTTON}><Expand size={20} /></button>
                    <button type="button" onClick={onExit} aria-label="Sair do modo ecrã" title="Sair do modo ecrã" className={HEADER_BUTTON}><X size={20} /></button>
                </div>
            </header>
            {fresh.length > 0 && <FreshCalls calls={fresh} court={courtNoun(tournament).one} byId={byId} />}
            <main className="min-h-0 flex-1" aria-live="polite">
                {/* Nobody can scroll a TV, so there everything has to fit; a phone or a tablet may scroll, from the top on each slide */}
                <div key={slide.key} className="h-full overflow-y-auto px-4 py-4 lg:overflow-hidden lg:px-8 lg:py-6">
                    {!bigCode && <h2 className="mb-4 text-xl font-semibold text-slate-200 lg:text-2xl">{slide.title}</h2>}
                    <div className={cn(slide.roomy ? '[@media(min-height:1000px)]:lg:[zoom:1.55]' : '[@media(min-height:801px)_and_(max-height:880px)]:lg:[zoom:.76] [@media(max-height:800px)]:lg:[zoom:.67]')}>{slide.body}</div>
                </div>
            </main>
            {slides.length > 1 && (
                <footer className="flex items-center gap-2 px-4 pb-4 lg:px-8 lg:pb-5" aria-hidden="true">
                    {slides.map((s, i) => <span key={s.key} className={`h-1.5 flex-1 rounded-full ${i === index % slides.length ? 'bg-brand-400' : 'bg-white/15'}`} />)}
                </footer>
            )}
        </div>
    );
};

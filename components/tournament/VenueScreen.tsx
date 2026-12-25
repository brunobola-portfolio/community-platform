import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Expand, Megaphone, X } from 'lucide-react';
import { inPlay } from '../../convex/lib/tournament/courts';
import { courtNoun } from '../../utils/tournamentText';
import { LiveQr } from './LiveQr';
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

/** The latest calls, in a band across the screen: "Pista 3 · Os Ases × Bola Preta". */
const FreshCalls: React.FC<{ calls: ViewMatch[]; court: string; byId: Map<string, ViewTeam> }> = ({ calls, court, byId }) => (
    <div role="status" className="flex flex-wrap items-center gap-x-10 gap-y-2 bg-brand-600 px-8 py-3 text-white">
        <Megaphone size={32} aria-hidden="true" className="shrink-0" />
        {calls.map(m => (
            <p key={m._id} className="text-3xl"><b className="mr-3">{court} {m.table}:</b>{byId.get(m.teamA ?? '')?.name} × {byId.get(m.teamB ?? '')?.name}</p>
        ))}
    </div>
);

/**
 * For the TV or projector in the room: big type, no menus, and it cycles on
 * its own between the calls, the table(s), the round being played and the
 * brackets. A fresh call also crosses every slide for three minutes. The QR
 * code in the corner puts the same page on everyone's phone.
 * Dark on purpose, like a scoreboard, whatever theme the laptop is in.
 */
export const VenueScreen: React.FC<VenueScreenProps> = ({ title, when, location, url, tournament, teams, matches, onExit }) => {
    const byId = useMemo(() => teamIndex(teams), [teams]);
    const [index, setIndex] = useState(0);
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

    const slides: Slide[] = phase === 'setup' || !matches.length
        ? [{ key: 'welcome', title: 'Bem-vindos', body: <WelcomeSlide when={when} location={location} url={url} /> }]
        : [...venueSlides({ tournament, teams, matches, byId }), { key: 'phone', title: 'Siga no telemóvel', body: <PhoneSlide url={url} /> }];
    const slide = slides[index % slides.length];
    const fresh = tournament.status === 'running' && slide.key !== 'calls'
        ? inPlay(matches).filter(m => clock.getTime() - (m.startedAt ?? 0) < FRESH_CALL_MS).sort((a, b) => (b.startedAt ?? 0) - (a.startedAt ?? 0)).slice(0, 3)
        : [];
    const bigCode = slide.key === 'welcome' || slide.key === 'phone';

    // Held in a ref: the parent re-renders on every result, and a new onExit must not restart
    // the 20-second rotation, or a busy afternoon would keep the TV on its first slide
    const exit = useRef(onExit);
    useEffect(() => { exit.current = onExit; }, [onExit]);

    useEffect(() => {
        const tick = window.setInterval(() => setClock(new Date()), 1000);
        const rotate = window.setInterval(() => setIndex(i => i + 1), SLIDE_SECONDS * 1000);
        const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && !document.fullscreenElement) exit.current(); if (e.key === 'ArrowRight') setIndex(i => i + 1); };
        window.addEventListener('keydown', onKey);
        return () => { window.clearInterval(tick); window.clearInterval(rotate); window.removeEventListener('keydown', onKey); };
    }, []);

    const fullscreen = () => { void document.documentElement.requestFullscreen?.().catch(() => undefined); };

    return (
        <div className="dark fixed inset-0 z-[100] flex flex-col overflow-hidden bg-dark-bg text-white">
            <header className="flex items-center gap-6 border-b border-white/10 px-8 py-4">
                <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold uppercase tracking-[0.3em] text-brand-300">{PHASE_LABEL[phase]}{total > 0 && ` · ${played}/${total} jogos`}</p>
                    <h1 className="truncate font-serif text-4xl font-bold md:text-5xl">{title}</h1>
                </div>
                {!bigCode && (
                    <div className="hidden items-center gap-3 md:flex">
                        <LiveQr url={url} className="h-32 w-32 p-2" />
                        <div className="max-w-36 text-base leading-snug">
                            <p className="font-semibold text-white">Siga no telemóvel</p>
                            <p className="text-slate-400">Aponte a câmara ao código</p>
                        </div>
                    </div>
                )}
                <div className="text-right">
                    <div className="text-4xl font-bold tabular-nums">{clock.toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' })}</div>
                    <div className="text-sm text-slate-400">{slide.title}</div>
                </div>
                <div className="flex gap-2">
                    <button type="button" onClick={fullscreen} aria-label="Ecrã inteiro" title="Ecrã inteiro" className="rounded-xl border border-white/15 p-3 hover:bg-white/10 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand-500"><Expand size={20} /></button>
                    <button type="button" onClick={onExit} aria-label="Sair do modo ecrã" title="Sair do modo ecrã" className="rounded-xl border border-white/15 p-3 hover:bg-white/10 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand-500"><X size={20} /></button>
                </div>
            </header>
            {fresh.length > 0 && <FreshCalls calls={fresh} court={courtNoun(tournament).one} byId={byId} />}
            <main className="flex-1 overflow-hidden px-8 py-6" aria-live="polite">
                {!bigCode && <h2 className="mb-4 text-2xl font-semibold text-slate-200">{slide.title}</h2>}
                {slide.body}
            </main>
            {slides.length > 1 && (
                <footer className="flex items-center gap-2 px-8 pb-5" aria-hidden="true">
                    {slides.map((s, i) => <span key={s.key} className={`h-1.5 flex-1 rounded-full ${i === index % slides.length ? 'bg-brand-400' : 'bg-white/15'}`} />)}
                </footer>
            )}
        </div>
    );
};

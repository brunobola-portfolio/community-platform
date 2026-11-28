import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CalendarDays, Expand, MapPin, X } from 'lucide-react';
import { StandingsTable } from './StandingsTable';
import { PublicRounds } from './PublicRounds';
import { PodiumStage } from './PodiumStage';
import { BracketView } from './BracketView';
import { LiveQr } from './LiveQr';
import { shortUrl } from '../../utils/qr';
import { currentRound, podium, progress, publicPhase, roundsOf, tables, teamIndex, type PublicPhase, type ViewMatch, type ViewTeam, type ViewTournament } from '../../utils/tournamentView';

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

type Slide = { key: string; title: string; body: React.ReactNode };

/** Before the draw: what, when and where, and the code to follow it on a phone. */
const WelcomeSlide: React.FC<{ when: string; location?: string; url: string }> = ({ when, location, url }) => (
    <div className="flex h-full flex-col items-center justify-center gap-16 text-center lg:flex-row lg:text-left">
        <div className="max-w-3xl space-y-6">
            <p className="flex items-center justify-center gap-4 text-4xl font-semibold text-white md:text-5xl lg:justify-start"><CalendarDays size={44} aria-hidden="true" className="shrink-0 text-brand-300" /> {when}</p>
            {location && <p className="flex items-center justify-center gap-4 text-3xl text-slate-200 md:text-4xl lg:justify-start"><MapPin size={40} aria-hidden="true" className="shrink-0 text-brand-300" /> {location}</p>}
            <p className="pt-4 text-2xl leading-relaxed text-slate-400 md:text-3xl">Os jogos e a classificação aparecem aqui assim que o sorteio estiver feito.</p>
        </div>
        <BigQr url={url} />
    </div>
);

const BigQr: React.FC<{ url: string }> = ({ url }) => (
    <figure className="flex flex-col items-center gap-4">
        <LiveQr url={url} className="h-72 w-72 p-3 md:h-80 md:w-80" />
        <figcaption className="text-center">
            <span className="block text-2xl font-semibold text-white">Siga no telemóvel</span>
            <span className="block text-lg text-slate-400">Aponte a câmara ao código</span>
        </figcaption>
    </figure>
);

/** Once a cycle: the code at full size, for whoever arrived late or sits at the back. */
const PhoneSlide: React.FC<{ url: string }> = ({ url }) => (
    <div className="flex h-full flex-col items-center justify-center gap-16 text-center lg:flex-row lg:text-left">
        <div className="max-w-3xl space-y-6">
            <p className="font-serif text-5xl font-bold text-white">A classificação no seu telemóvel</p>
            <ol className="space-y-3 text-3xl text-slate-200">
                <li><span className="mr-3 font-bold text-brand-300">1</span>Abra a câmara do telemóvel</li>
                <li><span className="mr-3 font-bold text-brand-300">2</span>Aponte ao código</li>
                <li><span className="mr-3 font-bold text-brand-300">3</span>Toque no link que aparece</li>
            </ol>
            <p className="pt-2 text-2xl text-slate-400">ou abra <span className="text-white">{shortUrl(url)}</span></p>
        </div>
        <BigQr url={url} />
    </div>
);

/**
 * For the TV or projector in the room: big type, no menus, and it cycles on
 * its own between the table(s), the round being played and the bracket. The
 * QR code in the corner puts the same page on everyone's phone.
 * Dark on purpose, like a scoreboard, whatever theme the laptop is in.
 */
export const VenueScreen: React.FC<VenueScreenProps> = ({ title, when, location, url, tournament, teams, matches, onExit }) => {
    const byId = useMemo(() => teamIndex(teams), [teams]);
    const [index, setIndex] = useState(0);
    const [clock, setClock] = useState(() => new Date());
    const live = currentRound(roundsOf(matches, teams));
    const top = podium(tournament, teams, matches);
    const { played, total } = progress(matches);
    const phase = publicPhase(tournament.status, played);
    // Points under each name on the podium; a knockout has no running total to show
    const byScore = tournament.scoring.rankBy === 'scored';
    const podiumScores = tournament.format === 'league' ? new Map(tables(tournament, teams, matches)[0]?.rows.map(r => [r.teamId, byScore ? r.scored : r.points])) : undefined;

    const slides: Slide[] = phase === 'setup' || !matches.length ? [{ key: 'welcome', title: 'Bem-vindos', body: <WelcomeSlide when={when} location={location} url={url} /> }] : [
        ...(top[0] ? [{ key: 'podium', title: 'Pódio', body: <PodiumStage top={top} scores={podiumScores} scoreLabel={byScore ? tournament.scoreLabel : 'pontos'} /> }] : []),
        ...(tournament.format !== 'knockout' ? tables(tournament, teams, matches).map(t => ({
            key: `t${t.group ?? ''}`,
            title: t.group ? `Classificação · Grupo ${t.group}` : 'Classificação',
            body: <StandingsTable rows={t.rows} teams={byId} rankBy={tournament.scoring.rankBy} scoreLabel={tournament.scoreLabel} qualifiers={t.group ? tournament.qualifiersPerGroup : undefined} large />,
        })) : []),
        ...(live ? [{ key: 'round', title: live.label, body: <PublicRounds teams={teams} matches={matches} byId={byId} scoreLabel={tournament.scoreLabel} large fixedRoundKey={live.key} /> }] : []),
        ...(matches.some(m => m.stage === 'knockout') ? [{ key: 'bracket', title: 'Quadro', body: <BracketView matches={matches} teams={byId} large /> }] : []),
        { key: 'phone', title: 'Siga no telemóvel', body: <PhoneSlide url={url} /> },
    ];
    const slide = slides[index % slides.length];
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

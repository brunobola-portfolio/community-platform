import React, { useEffect, useMemo, useState } from 'react';
import { Expand, X } from 'lucide-react';
import { StandingsTable } from './StandingsTable';
import { PublicRounds } from './PublicRounds';
import { PodiumStrip } from './PodiumStrip';
import { BracketView } from './BracketView';
import { currentRound, podium, progress, publicPhase, roundsOf, tables, teamIndex, type PublicPhase, type ViewMatch, type ViewTeam, type ViewTournament } from '../../utils/tournamentView';

interface VenueScreenProps {
    title: string;
    tournament: ViewTournament;
    teams: ViewTeam[];
    matches: ViewMatch[];
    onExit: () => void;
}

const PHASE_LABEL: Record<PublicPhase, string> = { setup: 'Sorteio', drawn: 'Sorteio feito', live: 'Ao vivo', finished: 'Resultado final' };

/** Seconds each slide stays up: long enough to find your team from the back of the room. */
const SLIDE_SECONDS = 20;

type Slide = { key: string; title: string; body: React.ReactNode };

/**
 * For the TV or projector in the room: big type, no menus, and it cycles on
 * its own between the table(s), the round being played and the bracket.
 * Dark on purpose, like a scoreboard, whatever theme the laptop is in.
 */
export const VenueScreen: React.FC<VenueScreenProps> = ({ title, tournament, teams, matches, onExit }) => {
    const byId = useMemo(() => teamIndex(teams), [teams]);
    const [index, setIndex] = useState(0);
    const [clock, setClock] = useState(() => new Date());
    const live = currentRound(roundsOf(matches, teams));
    const top = podium(tournament, teams, matches);
    const { played, total } = progress(matches);

    const slides: Slide[] = [
        ...(top[0] ? [{ key: 'podium', title: 'Pódio', body: <PodiumStrip top={top} large /> }] : []),
        ...(tournament.format !== 'knockout' ? tables(tournament, teams, matches).map(t => ({
            key: `t${t.group ?? ''}`,
            title: t.group ? `Classificação · Grupo ${t.group}` : 'Classificação',
            body: <StandingsTable rows={t.rows} teams={byId} rankBy={tournament.scoring.rankBy} scoreLabel={tournament.scoreLabel} qualifiers={t.group ? tournament.qualifiersPerGroup : undefined} large />,
        })) : []),
        ...(live ? [{ key: 'round', title: live.label, body: <PublicRounds teams={teams} matches={matches} byId={byId} scoreLabel={tournament.scoreLabel} large fixedRoundKey={live.key} /> }] : []),
        ...(matches.some(m => m.stage === 'knockout') ? [{ key: 'bracket', title: 'Quadro', body: <BracketView matches={matches} teams={byId} large /> }] : []),
    ];
    const slide = slides[index % Math.max(1, slides.length)];

    useEffect(() => {
        const tick = window.setInterval(() => setClock(new Date()), 1000);
        const rotate = window.setInterval(() => setIndex(i => i + 1), SLIDE_SECONDS * 1000);
        const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && !document.fullscreenElement) onExit(); if (e.key === 'ArrowRight') setIndex(i => i + 1); };
        window.addEventListener('keydown', onKey);
        return () => { window.clearInterval(tick); window.clearInterval(rotate); window.removeEventListener('keydown', onKey); };
    }, [onExit]);

    const fullscreen = () => { void document.documentElement.requestFullscreen?.().catch(() => undefined); };

    return (
        <div className="dark fixed inset-0 z-[100] flex flex-col overflow-hidden bg-dark-bg text-white">
            <header className="flex items-center gap-6 border-b border-white/10 px-8 py-5">
                <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold uppercase tracking-[0.3em] text-brand-300">{PHASE_LABEL[publicPhase(tournament.status, played)]} · {played}/{total} jogos</p>
                    <h1 className="truncate font-serif text-4xl font-bold md:text-5xl">{title}</h1>
                </div>
                <div className="text-right">
                    <div className="text-4xl font-bold tabular-nums">{clock.toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' })}</div>
                    <div className="text-sm text-slate-400">{slide?.title}</div>
                </div>
                <div className="flex gap-2">
                    <button type="button" onClick={fullscreen} aria-label="Ecrã inteiro" className="rounded-xl border border-white/15 p-3 hover:bg-white/10 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand-500"><Expand size={20} /></button>
                    <button type="button" onClick={onExit} aria-label="Sair do modo ecrã" className="rounded-xl border border-white/15 p-3 hover:bg-white/10 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand-500"><X size={20} /></button>
                </div>
            </header>
            <main className="flex-1 overflow-hidden px-8 py-6" aria-live="polite">
                <h2 className="mb-4 text-2xl font-semibold text-slate-200">{slide?.title}</h2>
                {slide?.body ?? <p className="text-2xl text-slate-400">Os jogos aparecem aqui depois do sorteio.</p>}
            </main>
            <footer className="flex items-center gap-2 px-8 pb-5" aria-hidden="true">
                {slides.map((s, i) => <span key={s.key} className={`h-1.5 flex-1 rounded-full ${i === index % slides.length ? 'bg-brand-400' : 'bg-white/15'}`} />)}
            </footer>
        </div>
    );
};

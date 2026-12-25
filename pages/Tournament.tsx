import React, { useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useQuery } from 'convex/react';
import { ArrowLeft, CalendarDays, MapPin, MonitorPlay, Trophy } from 'lucide-react';
import { api } from '../convex/_generated/api';
import { PageMeta } from '../components/PageMeta';
import { Button } from '../components/ui/UIComponents';
import { FinalPlacings } from '../components/tournament/FinalPlacings';
import { HowToPlay } from '../components/tournament/HowToPlay';
import { SideResults } from '../components/tournament/SideResults';
import { StandingsTable } from '../components/tournament/StandingsTable';
import { BracketView } from '../components/tournament/BracketView';
import { CallsBoard } from '../components/tournament/CallsBoard';
import { PublicRounds } from '../components/tournament/PublicRounds';
import { PodiumStrip } from '../components/tournament/PodiumStrip';
import { VenueScreen } from '../components/tournament/VenueScreen';
import { absoluteUrl, eventPath, formatEventDate, tournamentPath } from '../utils/share';
import { finalTable, phaseFor, podium, progress, publicPhase, qualifiersOf, sideResults, sideStagesOf, tables, teamIndex, type PublicPhase } from '../utils/tournamentView';
import { inPlay } from '../convex/lib/tournament/courts';
import { SIDE_LABEL } from '../convex/lib/tournament/rules';
import { poolName, BARRAGE_TEXT, MAIN_PLACES_NOTE, orderText, tableProps, tableTitle } from '../utils/tournamentText';
import { cn } from '../utils/cn';

type View = 'table' | 'rounds' | 'bracket';

const SECTION_TITLE = 'text-sm font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300';

const STATUS: Record<PublicPhase, { label: string; className: string }> = {
    setup: { label: 'Inscrições e sorteio', className: 'bg-slate-500/15 text-slate-700 dark:text-slate-300' },
    drawn: { label: 'Sorteio feito', className: 'bg-brand-500/15 text-brand-700 dark:text-brand-300' },
    live: { label: 'Ao vivo', className: 'bg-red-500/15 text-red-700 dark:text-red-300' },
    finished: { label: 'Terminado', className: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300' },
};

/**
 * The live tournament page: table, rounds and bracket, refreshed by itself
 * every time the board saves a result. `?ecra=1` turns it into the big screen
 * for the venue's TV or projector.
 */
export const TournamentPage: React.FC = () => {
    const { slug = '' } = useParams<{ slug: string }>();
    const [params, setParams] = useSearchParams();
    const data = useQuery(api.tournamentPublic.byEventSlug, { slug });
    const [view, setView] = useState<View | null>(null);
    const screen = params.get('ecra') === '1';

    const derived = useMemo(() => {
        if (!data?.tournament) return null;
        const { tournament, teams, matches } = data;
        return { byId: teamIndex(teams), groupTables: tables(tournament, teams, matches), top: podium(tournament, teams, matches), final: finalTable(tournament, teams, matches), sides: sideResults(teams, matches), progress: progress(matches, phaseFor(tournament, teams, matches).undrawn) };
    }, [data]);

    if (data === undefined) {
        return <div className="mx-auto max-w-5xl px-4 py-32"><div className="h-40 animate-pulse rounded-3xl bg-slate-200 dark:bg-white/5" /></div>;
    }
    if (data === null) {
        return (
            <div className="mx-auto max-w-xl px-4 py-32 text-center">
                <PageMeta title="Torneio não encontrado" />
                <h1 className="text-2xl font-semibold text-slate-900 dark:text-white">Torneio não encontrado</h1>
                <Link to="/events" className="mt-6 inline-block text-brand-700 underline dark:text-brand-400">Ver a agenda</Link>
            </div>
        );
    }

    const { event } = data;
    const meta = <PageMeta title={`Classificação — ${event.title}`} description={`Jogos, resultados e classificação ao vivo: ${event.title}.`} path={tournamentPath(event.slug)} />;

    if (!data.tournament || !derived) {
        return (
            <div className="mx-auto max-w-xl px-4 py-32 text-center">
                {meta}
                <Trophy size={40} className="mx-auto text-brand-600 dark:text-brand-400" />
                <h1 className="mt-4 text-2xl font-semibold text-slate-900 dark:text-white">{event.title}</h1>
                <p className="mt-2 text-slate-600 dark:text-slate-400">A classificação ainda não está disponível. Volte no dia do torneio.</p>
                <Link to={eventPath(event.slug)} className="mt-6 inline-block text-brand-700 underline dark:text-brand-400">Ver o evento</Link>
            </div>
        );
    }

    const { tournament, teams, matches } = data;
    if (screen) {
        return <VenueScreen title={event.title} when={formatEventDate(event.date)} location={event.location} url={absoluteUrl(tournamentPath(event.slug))} tournament={tournament} teams={teams} matches={matches} onExit={() => { params.delete('ecra'); setParams(params, { replace: true }); }} />;
    }

    const hasTable = tournament.format !== 'knockout';
    const hasBracket = matches.some(m => m.stage === 'knockout');
    const sides = sideStagesOf(matches);
    const views: { id: View; label: string }[] = [
        ...(hasTable || derived.final.length ? [{ id: 'table' as const, label: 'Classificação' }] : []),
        { id: 'rounds', label: hasTable ? 'Jornadas' : 'Jogos' },
        ...(hasBracket ? [{ id: 'bracket' as const, label: 'Quadro' }] : []),
    ];
    // While the final stage is on, that is what people open the page for
    const usual: View = hasBracket && tournament.status === 'running' ? 'bracket' : views[0].id;
    const active = views.find(v => v.id === view)?.id ?? usual;
    const phase = publicPhase(tournament.status, derived.progress.played);

    return (
        <div className="mx-auto max-w-5xl px-4 pb-24 pt-28 md:pt-32">
            {meta}
            <Link to={eventPath(event.slug)} className="inline-flex items-center gap-1 text-sm text-slate-600 hover:text-brand-700 dark:text-slate-400 dark:hover:text-brand-300"><ArrowLeft size={14} /> Evento</Link>

            <header className="mt-4 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
                <div>
                    <span className={cn('inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wider', STATUS[phase].className)}>
                        {phase === 'live' && <span className="h-2 w-2 animate-pulse rounded-full bg-red-500" aria-hidden="true" />}
                        {STATUS[phase].label}
                    </span>
                    <h1 className="mt-3 font-serif text-3xl font-bold text-slate-900 md:text-5xl dark:text-white">{event.title}</h1>
                    <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-slate-600 dark:text-slate-400">
                        <span className="inline-flex items-center gap-1"><CalendarDays size={14} /> {formatEventDate(event.date)}</span>
                        <span className="inline-flex items-center gap-1"><MapPin size={14} /> {event.location}</span>
                        {derived.progress.total > 0 && <span>{derived.progress.played} de {derived.progress.total} jogos</span>}
                    </p>
                </div>
                <Button variant="outline" size="sm" onClick={() => { params.set('ecra', '1'); setParams(params); }}><MonitorPlay size={14} /> Modo ecrã</Button>
            </header>

            {derived.top[0] && <PodiumStrip top={derived.top} className="mt-8" />}
            <SideResults results={derived.sides} className="mt-3" />
            {tournament.status === 'running' && inPlay(matches).length > 0 && (
                <section className="mt-8 space-y-3">
                    <h2 className={SECTION_TITLE}>A jogar agora</h2>
                    <CallsBoard tournament={tournament} matches={matches} byId={derived.byId} />
                </section>
            )}

            <div role="tablist" aria-label="Vista" className="mt-8 flex gap-1 rounded-2xl border border-slate-200 bg-slate-100 p-1 dark:border-white/10 dark:bg-white/5">
                {views.map(v => (
                    <button key={v.id} type="button" role="tab" aria-selected={active === v.id} onClick={() => setView(v.id)} className={cn('flex-1 rounded-xl px-2 py-2 text-sm font-semibold sm:px-4 transition focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand-500', active === v.id ? 'bg-white text-slate-900 shadow dark:bg-brand-600 dark:text-white' : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white')}>
                        {v.label}
                    </button>
                ))}
            </div>

            <div role="tabpanel" className="mt-6 space-y-6">
                {active === 'table' && derived.final.length > 0 && (
                    <section className="space-y-2">
                        <h2 className={SECTION_TITLE}>Classificação final</h2>
                        <FinalPlacings places={derived.final} />
                        {sideStagesOf(matches).length > 0 && <p className="text-xs text-slate-600 dark:text-slate-400">{MAIN_PLACES_NOTE}</p>}
                    </section>
                )}
                {active === 'table' && hasTable && (teams.length ? derived.groupTables.map(t => (
                    <section key={t.group ?? 'liga'} className="space-y-2">
                        {(t.group || hasBracket) && <h2 className={SECTION_TITLE}>{t.group ? poolName(tournament, t.group) : tableTitle(tournament, matches)}</h2>}
                        <StandingsTable rows={t.rows} teams={derived.byId} {...tableProps(tournament)} qualifiers={qualifiersOf(tournament, t.group)} />
                    </section>
                )) : <p className="text-slate-600 dark:text-slate-400">As equipas aparecem aqui depois do sorteio.</p>)}
                {active === 'table' && hasTable && teams.length > 0 && <p className="text-xs text-slate-500 dark:text-slate-400">{tournament.format === 'groups' && tournament.groupMode === 'barrage' ? BARRAGE_TEXT : orderText(tournament.scoring)}</p>}
                {active === 'rounds' && <PublicRounds tournament={tournament} teams={teams} matches={matches} byId={derived.byId} />}
                {active === 'bracket' && (
                    <section className="space-y-3">
                        {sides.length > 0 && <h2 className={SECTION_TITLE}>Principal</h2>}
                        <BracketView matches={matches} teams={derived.byId} />
                    </section>
                )}
                {active === 'bracket' && sides.map(side => (
                    <section key={side} className="space-y-3">
                        <h2 className={SECTION_TITLE}>{SIDE_LABEL[side]}</h2>
                        <BracketView matches={matches} teams={derived.byId} stage={side} />
                    </section>
                ))}
                <HowToPlay tournament={tournament} open={phase === 'setup'} />
                <p className="text-xs text-slate-500 dark:text-slate-400">Atualiza sozinho a cada resultado lançado pela organização.</p>
            </div>
        </div>
    );
};

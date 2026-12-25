import React from 'react';
import { useMutation } from 'convex/react';
import { Loader2, Megaphone } from 'lucide-react';
import { Button } from '../../../../components/ui/UIComponents';
import { api } from '../../../../convex/_generated/api';
import type { Doc, Id } from '../../../../convex/_generated/dataModel';
import { freeCourts, inPlay, readyMatches, suggestCalls } from '../../../../convex/lib/tournament/courts';
import { isPending, type ViewMatch, type ViewTeam } from '../../../../utils/tournamentView';
import { courtNoun, plural } from '../../../../utils/tournamentText';
import { useRun, type Notify } from '../useRun';
import { MatchCard } from './MatchCard';

interface CourtsPanelProps {
    tournament: Doc<'tournaments'>;
    matches: ViewMatch[];
    byId: Map<string, ViewTeam>;
    notify: Notify;
}

/** Suggestions beyond these would push the matches being played off a phone screen. */
const MAX_SUGGESTIONS = 4;

const Versus: React.FC<{ match: ViewMatch; byId: Map<string, ViewTeam> }> = ({ match, byId }) => (
    <span className="font-medium text-white">{byId.get(match.teamA ?? '')?.name} <span className="font-normal text-slate-500">contra</span> {byId.get(match.teamB ?? '')?.name}</span>
);

/**
 * The courts right now: what is being played, which court is free and who goes
 * there next. A saved result frees the court and the next match shows up here.
 */
export const CourtsPanel: React.FC<CourtsPanelProps> = ({ tournament, matches, byId, notify }) => {
    const call = useMutation(api.tournamentCourts.call);
    const callNext = useMutation(api.tournamentCourts.callNext);
    const { busy, run } = useRun(notify);
    const { one, many } = courtNoun(tournament);
    const court = one.toLowerCase();
    const playing = inPlay(matches);
    const free = tournament.tables ? freeCourts(matches, tournament.tables).length : undefined;
    const calls = suggestCalls(matches, tournament.tables);
    const called = new Set(calls.map(c => c.matchId));
    const queue = readyMatches(matches).filter(m => !called.has(m._id));
    const waiting = !calls.length && Boolean(free) && matches.some(isPending);
    const matchOf = (id: string) => matches.find(m => m._id === id) as ViewMatch;
    if (!playing.length && !calls.length && !waiting) return null;

    return (
        <section aria-label={`${one}s agora`} className="space-y-3 rounded-3xl border border-white/10 bg-black/20 p-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                    <h3 className="text-lg font-semibold text-white">{many.replace(/^./, c => c.toUpperCase())}</h3>
                    <p className="text-sm text-slate-400">{plural(playing.length, 'jogo a decorrer', 'jogos a decorrer')}{free !== undefined && ` · ${plural(free, `${court} livre`, `${many} livres`)}`}</p>
                </div>
                {calls.length > 0 && (
                    <Button disabled={busy} className="min-h-12" onClick={() => void run(() => callNext({ tournamentId: tournament._id }), n => `${plural(n, 'jogo chamado', 'jogos chamados')}. Aparecem no televisor e nos telemóveis.`)}>
                        {busy ? <Loader2 size={16} className="animate-spin" /> : <Megaphone size={16} />} {calls.length === 1 ? 'Chamar o próximo jogo' : `Chamar os próximos ${calls.length} jogos`}
                    </Button>
                )}
            </div>

            {calls.length > 0 && (
                <ul className="space-y-2">
                    {calls.slice(0, MAX_SUGGESTIONS).map(c => (
                        <li key={c.matchId} className="flex items-center gap-3 rounded-2xl border border-dashed border-emerald-500/40 bg-emerald-500/[0.06] p-3 text-sm">
                            <span className="shrink-0 rounded-lg bg-emerald-500/15 px-2.5 py-1 font-semibold text-emerald-300">{one} {c.table}</span>
                            <span className="min-w-0 flex-1"><Versus match={matchOf(c.matchId)} byId={byId} /></span>
                            <Button size="sm" variant="outline" className="min-h-11 shrink-0" disabled={busy} aria-label={`Chamar para a ${court} ${c.table}`} onClick={() => void run(() => call({ id: c.matchId as Id<'tournamentMatches'>, table: c.table }), n => `${one} ${n}: jogo chamado.`)}>Chamar</Button>
                        </li>
                    ))}
                    {calls.length > MAX_SUGGESTIONS && <li className="px-3 text-xs text-slate-500">e mais {calls.length - MAX_SUGGESTIONS}.</li>}
                </ul>
            )}
            {waiting && <p className="rounded-2xl border border-dashed border-white/15 p-3 text-sm text-slate-400">Não há jogos para chamar agora. Os que faltam esperam por equipas que ainda estão a jogar, por um jogo adiado ou pelo sorteio seguinte.</p>}

            {playing.length > 0 && (
                <div className="grid gap-3 xl:grid-cols-2">
                    {playing.map(m => <MatchCard key={m._id} match={m} tournament={tournament} byId={byId} notify={notify} tableOptions={tournament.tables ?? Math.max(playing.length, m.table ?? 1)} />)}
                </div>
            )}
            {queue.length > 0 && (
                <p className="text-xs text-slate-400"><b className="text-slate-300">A seguir:</b> {queue.slice(0, 3).map(m => `${byId.get(m.teamA ?? '')?.name} × ${byId.get(m.teamB ?? '')?.name}`).join(' · ')}{queue.length > 3 && ` · e mais ${queue.length - 3}`}</p>
            )}
        </section>
    );
};

import React, { useState } from 'react';
import { useMutation } from 'convex/react';
import { AlertTriangle, ArrowLeft, Loader2, Shuffle } from 'lucide-react';
import { Button } from '../../../components/ui/UIComponents';
import { api } from '../../../convex/_generated/api';
import type { Doc } from '../../../convex/_generated/dataModel';
import { FORMAT_LABELS } from '../../../convex/lib/tournament/rules';
import { barrageError } from '../../../convex/lib/tournament/barrage';
import { clubKey } from '../../../convex/lib/tournament/pairing';
import { MAX_MATCHES, groupsError, roundRobinMatchCount } from '../../../convex/lib/tournament/schedule';
import { cn } from '../../../utils/cn';
import { entryNoun, type ViewTeam } from '../../../utils/tournamentView';
import { DrawPlan } from './DrawPlan';
import { useRun, type Notify } from './useRun';

interface DrawPanelProps {
    tournament: Doc<'tournaments'>;
    teams: ViewTeam[];
    notify: Notify;
    onGoToTeams: () => void;
}

/** Why this list cannot be drawn with these rules, or null. */
function drawBlocker(tournament: Doc<'tournaments'>, count: number): string | null {
    const { format, groupMode, groupCount = 2, qualifiersPerGroup = 2, legs, teamSize } = tournament;
    if (count < 2) return `São precisos pelo menos 2 ${entryNoun(teamSize).many}.`;
    if (format === 'groups' && groupMode === 'barrage') return barrageError(count);
    if (format !== 'groups' && format !== 'league') return null;
    const badGroups = format === 'groups' ? groupsError(count, groupCount, qualifiersPerGroup) : null;
    if (badGroups) return badGroups;
    const total = roundRobinMatchCount(count, format === 'groups' ? groupCount : 1, legs);
    return total > MAX_MATCHES ? `Este sorteio daria ${total} jogos (máximo ${MAX_MATCHES}). Use mais grupos ou uma eliminatória.` : null;
}

/** Clubs with more than one team in: only then is there anyone to keep apart. */
function sharedClubs(teams: ViewTeam[]): boolean {
    const clubs = teams.map(t => clubKey(t.club)).filter(Boolean);
    return new Set(clubs).size < clubs.length;
}

/** Before the draw: a check of who is in, how it will be drawn and what comes out. */
export const DrawPanel: React.FC<DrawPanelProps> = ({ tournament, teams, notify, onGoToTeams }) => {
    const generate = useMutation(api.tournamentMatches.generate);
    const { busy, run } = useRun(notify);
    const [random, setRandom] = useState(true);
    const [avoidSameClub, setAvoidSameClub] = useState(true);
    const [minutes, setMinutes] = useState('');
    const active = teams.filter(t => !t.withdrawn);
    const unpaid = active.filter(t => !t.paid).length;
    const noun = entryNoun(tournament.teamSize);
    const seeded = active.some(t => t.seed);
    const blocker = drawBlocker(tournament, active.length);
    // In a league everyone meets everyone: there is nothing to keep apart
    const canSplitClubs = random && tournament.format !== 'league' && sharedClubs(active);

    return (
        <section className="space-y-5 rounded-3xl border border-white/10 bg-white/[0.03] p-6">
            <div>
                <p className="text-xs font-bold uppercase tracking-widest text-brand-400">Passo 3 de 4 · Sorteio</p>
                <h3 className="mt-1 text-xl font-semibold text-white">{FORMAT_LABELS[tournament.format]} com {active.length} {active.length === 1 ? noun.one : noun.many}</h3>
                {!blocker && <DrawPlan tournament={tournament} count={active.length} minutes={minutes} onMinutes={setMinutes} />}
            </div>

            <div role="radiogroup" aria-label="Como sortear" className="grid gap-3 sm:grid-cols-2">
                {[
                    { value: true, title: 'Sorteio aleatório', text: `O computador baralha ${noun.one === 'equipa' ? 'as' : 'os'} ${noun.many}. Justo e sem discussões.` },
                    { value: false, title: seeded ? 'Por cabeças de série' : 'Pela ordem das letras', text: seeded ? 'Respeita as cabeças de série definidas nas equipas.' : 'A, B, C… pela ordem em que entraram.' },
                ].map(o => (
                    <button key={String(o.value)} type="button" role="radio" aria-checked={random === o.value} onClick={() => setRandom(o.value)} className={cn('rounded-2xl border p-4 text-left transition focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand-500', random === o.value ? 'border-brand-500 bg-brand-500/10' : 'border-white/10 hover:border-white/25')}>
                        <div className="font-semibold text-white">{o.title}</div>
                        <p className="mt-1 text-xs text-slate-400">{o.text}</p>
                    </button>
                ))}
            </div>

            {canSplitClubs && !blocker && (
                <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-white/10 bg-black/20 p-4 text-sm text-slate-200">
                    <input type="checkbox" checked={avoidSameClub} onChange={e => setAvoidSameClub(e.target.checked)} className="mt-0.5 h-5 w-5 accent-brand-500" />
                    <span>Separar equipas do mesmo clube<span className="block text-xs text-slate-400">{tournament.format === 'groups' ? 'Ficam em grupos diferentes, sempre que for possível.' : 'Não se encontram na primeira ronda, sempre que for possível.'}</span></span>
                </label>
            )}

            {unpaid > 0 && !blocker && (
                <p className="flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-100">
                    <AlertTriangle size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
                    {unpaid === 1 ? `1 ${noun.one} ainda não pagou.` : `${unpaid} ${noun.many} ainda não pagaram.`} Pode sortear na mesma e marcar os pagamentos depois.
                </p>
            )}
            {blocker && <p role="alert" className="rounded-xl border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-200">{blocker}</p>}

            <div className="flex flex-wrap items-center gap-3">
                <Button disabled={busy || Boolean(blocker)} onClick={() => void run(() => generate({ tournamentId: tournament._id, random, avoidSameClub: canSplitClubs && avoidSameClub }), 'Sorteio feito. Os jogos estão prontos: imprima as folhas das jornadas e lance os resultados.')}>
                    {busy ? <Loader2 size={16} className="animate-spin" /> : <Shuffle size={16} />} Fazer o sorteio
                </Button>
                <Button variant="ghost" onClick={onGoToTeams}><ArrowLeft size={16} /> Rever {noun.many}</Button>
                <p className="text-xs text-slate-400">Depois do sorteio, a lista e as regras ficam fixas e o site deixa de aceitar inscrições. Se for preciso, «Refazer sorteio» volta atrás (pede confirmação se já houver resultados).</p>
            </div>
        </section>
    );
};

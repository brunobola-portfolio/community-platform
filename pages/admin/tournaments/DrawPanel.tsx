import React, { useState } from 'react';
import { useMutation } from 'convex/react';
import { AlertTriangle, ArrowLeft, Loader2, Shuffle } from 'lucide-react';
import { Button } from '../../../components/ui/UIComponents';
import { api } from '../../../convex/_generated/api';
import type { Doc } from '../../../convex/_generated/dataModel';
import { FORMAT_LABELS } from '../../../convex/lib/tournament/rules';
import { bracketSize, hasThirdPlace } from '../../../convex/lib/tournament/bracket';
import { MAX_MATCHES, groupsError, roundRobinMatchCount } from '../../../convex/lib/tournament/schedule';
import { cn } from '../../../utils/cn';
import { entryNoun, type ViewTeam } from '../../../utils/tournamentView';
import { useRun, type Notify } from './useRun';

interface DrawPanelProps {
    tournament: Doc<'tournaments'>;
    teams: ViewTeam[];
    notify: Notify;
    onGoToTeams: () => void;
}

/** What the draw will produce, in numbers people can check before pressing the button. */
function preview(tournament: Doc<'tournaments'>, n: number): string[] {
    const { one, many } = entryNoun(tournament.teamSize);
    if (tournament.format === 'league') {
        const rounds = (n % 2 === 0 ? n - 1 : n) * tournament.legs;
        const lines = [`${rounds} jornadas, ${(n * (n - 1) / 2) * tournament.legs} jogos, ${Math.floor(n / 2)} ${Math.floor(n / 2) === 1 ? 'mesa' : 'mesas'} por jornada.`];
        if (n % 2 === 1) lines.push(`Número ímpar de ${many}: em cada jornada ${one === 'equipa' ? 'uma' : 'um'} ${one} fica de folga (cada um folga uma vez).`);
        return lines;
    }
    if (tournament.format === 'groups') {
        const g = tournament.groupCount ?? 2;
        return [`${g} grupos de ${Math.floor(n / g)}${n % g ? ` a ${Math.ceil(n / g)}` : ''} ${many}; passam ${tournament.qualifiersPerGroup ?? 2} por grupo para a fase final${tournament.thirdPlace ? ', com jogo do 3.º lugar' : ''}.`];
    }
    const size = bracketSize(n);
    const games = n - size / 2;
    const lines = [`Quadro de ${size}: ${games} ${games === 1 ? 'jogo' : 'jogos'} na 1.ª eliminatória${tournament.thirdPlace && hasThirdPlace(n) ? ', com jogo do 3.º lugar' : ''}.`];
    if (size > n) lines.push(`${size - n} ${size - n === 1 ? `${one} passa` : `${many} passam`} diretamente à ronda seguinte (${one === 'equipa' ? 'isentas' : 'isentos'}).`);
    return lines;
}

/** Before the draw: a check of who is in, how it will be drawn and what comes out. */
export const DrawPanel: React.FC<DrawPanelProps> = ({ tournament, teams, notify, onGoToTeams }) => {
    const generate = useMutation(api.tournamentMatches.generate);
    const { busy, run } = useRun(notify);
    const [random, setRandom] = useState(true);
    const active = teams.filter(t => !t.withdrawn);
    const unpaid = active.filter(t => !t.paid).length;
    const noun = entryNoun(tournament.teamSize);
    const seeded = active.some(t => t.seed);
    const baseBlocker = active.length < 2
        ? `São precisos pelo menos 2 ${noun.many}.`
        : tournament.format === 'groups' ? groupsError(active.length, tournament.groupCount ?? 2, tournament.qualifiersPerGroup ?? 2) : null;
    const matchTotal = tournament.format === 'knockout' ? 0 : roundRobinMatchCount(active.length, tournament.format === 'groups' ? tournament.groupCount ?? 2 : 1, tournament.legs);
    const tooManyText = matchTotal > MAX_MATCHES ? `Este sorteio daria ${matchTotal} jogos (máximo ${MAX_MATCHES}). Use mais grupos ou uma eliminatória.` : null;
    const blocker = baseBlocker ?? tooManyText;

    return (
        <section className="space-y-5 rounded-3xl border border-white/10 bg-white/[0.03] p-6">
            <div>
                <p className="text-xs font-bold uppercase tracking-widest text-brand-400">Passo 3 de 4 · Sorteio</p>
                <h3 className="mt-1 text-xl font-semibold text-white">{FORMAT_LABELS[tournament.format]} com {active.length} {active.length === 1 ? noun.one : noun.many}</h3>
                {!blocker && <ul className="mt-2 space-y-1 text-sm text-slate-300">{preview(tournament, active.length).map(l => <li key={l}>{l}</li>)}</ul>}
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

            {unpaid > 0 && !blocker && (
                <p className="flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-100">
                    <AlertTriangle size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
                    {unpaid === 1 ? `1 ${noun.one} ainda não pagou.` : `${unpaid} ${noun.many} ainda não pagaram.`} Pode sortear na mesma e marcar os pagamentos depois.
                </p>
            )}
            {blocker && <p role="alert" className="rounded-xl border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-200">{blocker}</p>}

            <div className="flex flex-wrap items-center gap-3">
                <Button disabled={busy || Boolean(blocker)} onClick={() => void run(() => generate({ tournamentId: tournament._id, random }), 'Sorteio feito. Os jogos estão prontos: imprima as folhas das jornadas e lance os resultados.')}>
                    {busy ? <Loader2 size={16} className="animate-spin" /> : <Shuffle size={16} />} Fazer o sorteio
                </Button>
                <Button variant="ghost" onClick={onGoToTeams}><ArrowLeft size={16} /> Rever {noun.many}</Button>
                <p className="text-xs text-slate-500">Depois do sorteio, a lista e as regras ficam fixas. Se for preciso, «Refazer sorteio» volta atrás (pede confirmação se já houver resultados).</p>
            </div>
        </section>
    );
};
